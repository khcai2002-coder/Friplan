import { buildAdoptedItem, canChangeAdoptedStop, evaluatePoll, mergeAdoptedItems, presentPoll, restorePoll } from './utils/polls';
import { isTripAccessLost } from './firebase/tripData';
import { dayMoveFields, type StopInput } from './firebase/itemData';
import { changeToDocData } from './firebase/pollData';
import type { PendingSearchPlace } from './components/desk/LiveMap';
import { buildPublicShare } from './utils/publicShare';
import { visibleItems, type ShelfEntry } from './utils/shelf';
import { shelfSections } from './utils/shelfUi';
import * as demoShelf from './data/demoShelf';
import { addDemoCompanions, deleteDemoTrip, endDemoTrip } from './data/demoTrips';
import { canDeleteFromTicket, datesShrinkImpact, ticketMember, type PastCompanion } from './utils/ticket';
import React, { useEffect, useState } from 'react';
import type {
  ItineraryItem,
  LegacyPoll,
  Member,
  LocalPoll,
  PollChangeInput,
  ScreenId,
  MemoItem,
  MemoOwners,
  Trip,
  UserRole,
} from './types/trip';
import {
  COVER_IMAGES,
  INITIAL_TRIPS,
} from './data/mockTrips';
import {
  applyPollVote,
  canDeleteMemo, canEndTrip, canLeaveTrip, canManageItem, canManageMemo, canRemoveMember,
  canTickMemo, editable, isHistoryTrip, removeDemoMember,
  dayPrimaryChanges,
  sortItineraryItems,
} from './utils/tripRules';
import { mockCityCenter } from './data/mockPlaces';
import { LoginTripListScreen } from './components/LoginTripListScreen';
import { parseJoinHash } from './utils/invite';
import { pickInitialTripId, shouldShowEmptyDesk } from './utils/desk';
import { isRealMode } from './firebase/config';
import { useAuth } from './firebase/AuthProvider';
import { canReadMemo, isMemoTickedByMember, pendingConfirmation, pendingTodos, rememberPendingStops, toggleMemoForMember } from './utils/todos';
import {
  EmptyTravelDesk,
  TravelDeskWorkspace,
  type ConfirmDateImpact,
  type PollProposalPayload,
  type TripMetaUpdatePayload,
} from './components/TravelDeskWorkspace';
import { PureSharePreview } from './components/PureSharePreview';
import {
  AlbumNoticeModal,
  CreateTripModal,
  InviteJoinModal,
  LockConfirmModal,
} from './components/Modals';

const STORAGE_KEY = 'friplan_notebook_trips_v5';

type SavedTrip = Omit<Trip, 'polls'> & { polls: (LegacyPoll | LocalPoll)[] };

function normalizeTripData(trip: SavedTrip): Trip {
  const now = Date.now();
  // These demo stops predate the poll-<id> convention, including in old saves.
  const seededPolls = new Map([['lsb-3', 'poll-ramiro-adopted'], ['png-3', 'poll-png-done']]);
  return {
    ...trip,
    isHistory: isHistoryTrip(trip),
    departed: trip.departed ?? [],
    items: (trip.items ?? []).map(item => {
      const fromPollId = seededPolls.get(item.id);
      if (fromPollId) return { ...item, id: `poll-${fromPollId}`, fromPollId };
      if (item.fromPollId || item.addedBy) return item;
      // Legacy demo stops only saved the adder's display name.
      return { ...item, addedBy: trip.members.find(m => m.name === item.createdBy)?.id };
    }),
    polls: (trip.polls ?? []).map(poll => restorePoll(poll, trip.members.length, now)),
    memos: (trip.memos ?? []).map((memo) => {
      const legacy = memo as typeof memo & {
        completedById?: string;
        completedByName?: string;
      };
      if (memo.scope === 'public') {
        const doneBy = Array.isArray(memo.doneBy)
          ? memo.doneBy
          : legacy.completed && legacy.completedById
            ? [legacy.completedById]
            : [];
        return {
          id: memo.id,
          createdAt: memo.createdAt,
          text: memo.text,
          scope: 'public' as const,
          doneBy,
          ownerMode: memo.ownerMode ?? 'all',
          ownerIds: memo.ownerIds ?? [],
          createdBy: memo.createdBy,
          assigneeId: memo.assigneeId,
          reminderTime: memo.reminderTime,
        };
      }
      return {
        id: memo.id,
        createdAt: memo.createdAt,
        text: memo.text,
        scope: 'private' as const,
        completed: Boolean(memo.completed),
        ownerId: memo.ownerId,
        assigneeId: memo.assigneeId,
        reminderTime: memo.reminderTime,
      };
    }),
  };
}

function loadInitialTrips(): Trip[] {
  if (isRealMode) return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_TRIPS.map(normalizeTripData);
    const parsed = JSON.parse(raw) as SavedTrip[];
    if (Array.isArray(parsed)) {
      return parsed.map(normalizeTripData);
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
  return INITIAL_TRIPS.map(normalizeTripData);
}

export default function App({ data }: { data?: typeof import('./firebase/data') }) {
  const { user } = useAuth();
  const uid = user?.uid;
  const autostart =
    !isRealMode &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(autostart);
  const [demoRole, setRole] = useState<UserRole>('organizer');
  const [storedTrips, setTrips] = useState<Trip[]>(loadInitialTrips);
  const [pollClock, setPollClock] = useState(Date.now);
  const trips = React.useMemo(() => storedTrips.map(trip => {
    const isHistory = trip.isHistory || isHistoryTrip(trip, new Date(pollClock));
    return isHistory ? { ...trip, isHistory, countdownLabel: '旅程已结束' } : trip;
  }), [storedTrips, pollClock]);
  const [activeTripId, setActiveTripId] = useState(isRealMode ? '' : INITIAL_TRIPS[0].id);
  const [openingId, setOpeningId] = useState('');
  const [tripLoad, setTripLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [requestedScreen, setScreen] = useState<ScreenId | 'TRIPS'>(autostart || uid ? 'P2' : 'P1');
  const [hash, setHash] = useState(() => isRealMode ? location.hash : '');

  useEffect(() => {
    if (!isRealMode) return;
    const onChange = () => setHash(location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const [mapDayFilter, setMapDayFilter] = useState<number | 'all'>('all');

  // Modals
  const [showCreateTrip, setShowCreateTrip] = useState(false);
  const [creating, setCreating] = useState(false);
  const [showInviteJoin, setShowInviteJoin] = useState(false);
  const [showAlbumNotice, setShowAlbumNotice] = useState(false);
  const [showLockConfirm, setShowLockConfirm] = useState(false);
  const [itemModalState, setItemModalState] = useState<{
    initialDay?: number;
    initialPlace?: PendingSearchPlace;
    open: boolean;
    mode: 'add' | 'edit';
    editingItem: ItineraryItem | null;
    restore?: ShelfEntry;
  }>({
    open: false,
    mode: 'add',
    editingItem: null,
  });

  const cleanedSession = React.useRef<string | undefined>(undefined);

  // Toast feedback
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!isRealMode || !data || !uid) return;
    const cleanup = () => { void data.cleanupDepartedTrips(uid).catch(console.warn); };
    if (cleanedSession.current !== uid) {
      cleanedSession.current = uid;
      cleanup();
    }
    let remembered: string | null = null;
    try {
      remembered = window.localStorage.getItem(`friplan_last_trip:${uid}`);
    } catch { /* Storage is optional. */ }
    return data.subscribeMyTrips(uid, (incoming, activity) => {
      setTripLoad('ready');
      setActiveTripId(current => pickInitialTripId(incoming, current || remembered, activity));
      setTrips(previous => {
        // Preserve the separate stop snapshot and local desk state.
        const local = new Map(previous.map(trip => [trip.id, trip]));
        return incoming.map(trip => {
          const old = local.get(trip.id);
          if (!old) return trip;
          const { items, polls, dailyNotes } = old;
          return { ...trip, items, polls, dailyNotes };
        });
      });
    }, () => {
      setTripLoad('error');
      setToast('无法读取行程，请稍后重试');
    }, id => {
      setOpeningId(current => current === id ? '' : current);
      cleanup();
    });
  }, [data, uid]);

  useEffect(() => {
    if (isRealMode) return;
    try {
      const saved = storedTrips.map(trip => ({
        ...trip,
        polls: trip.polls.map(({ status, remainingHours, remainingMinutes, yesVoterIds, noVoterIds, ...poll }) => poll),
      }));
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore quota errors
    }
  }, [storedTrips]);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // A create/join can finish before its membership listener publishes the trip.
  const selectedTrip = trips.find(t => t.id === (openingId || activeTripId)) ?? (isRealMode ? undefined : trips[0]);
  useEffect(() => {
    if (!openingId || !selectedTrip) return;
    setActiveTripId(openingId);
    setOpeningId('');
  }, [openingId, selectedTrip]);
  // Losing membership can also switch desks without an explicit selection.
  React.useLayoutEffect(() => {
    setScreen(s => s === 'PURE_SHARE' ? 'P2' : s);
    setShowLockConfirm(false);
    setShowAlbumNotice(false);
    setItemModalState(state => state.open ? { ...state, open: false, editingItem: null } : state);
  }, [selectedTrip?.id]);

  const [snapshot, setSnapshot] = useState<{ tripId: string; polls: LocalPoll[]; synced: boolean }>();
  const [pollError, setPollError] = useState<string>();
  useEffect(() => {
    const timer = window.setInterval(() => setPollClock(Date.now()), 60000);
    return () => window.clearInterval(timer);
  }, []);
  const activeTrip = React.useMemo(() => {
    if (!selectedTrip) return selectedTrip;
    const source = snapshot?.tripId === selectedTrip.id ? snapshot.polls : selectedTrip.polls;
    const pollSync: Trip['pollSync'] = pollError ? 'error'
      : snapshot?.tripId === selectedTrip.id && snapshot.synced ? 'synced' : 'syncing';
    const now = Math.max(pollClock, Date.now());
    const polls = source.map(poll => presentPoll(poll, now));
    const items = sortItineraryItems(mergeAdoptedItems(selectedTrip.items, polls));
    return isRealMode ? { ...selectedTrip, polls, items, pollSync } : { ...selectedTrip, polls, items };
  }, [selectedTrip, snapshot, pollClock, pollError]);
  // Keep the full trip for local writes, including votes that replace the trip.
  const sections = React.useMemo(() => activeTrip ? shelfSections(activeTrip) : [], [activeTrip]);
  const deskItems = React.useMemo(() => activeTrip ? visibleItems(activeTrip) : [], [activeTrip]);
  const currentMember = isRealMode
    ? activeTrip?.members.find(m => m.id === uid)
    : activeTrip?.members.find(m => m.role === demoRole) ?? activeTrip?.members[0];
  const role = currentMember?.role ?? demoRole;
  const screen = isRealMode && uid && (!currentMember || requestedScreen === 'P1') ? 'P2' : requestedScreen;
  const canManageTrip = screen === 'P2' && activeTrip && canEndTrip(role, activeTrip);

  const [syncedItemsId, setSyncedItemsId] = useState('');
  const openTripId = isRealMode && activeTrip && currentMember && screen !== 'TRIPS' && !hash.startsWith('#/join') ? activeTrip.id : '';
  useEffect(() => {
    if (!uid || !openTripId) return;
    try {
      window.localStorage.setItem(`friplan_last_trip:${uid}`, openTripId);
    } catch { /* Use membership timestamps when storage is unavailable. */ }
  }, [uid, openTripId]);
  useEffect(() => {
    if (!data || !openTripId || !uid) return;
    function replaceItems(items: ItineraryItem[], synced: boolean) {
      setSyncedItemsId(synced ? openTripId : '');
      setTrips(previous => previous.map(trip => {
        if (trip.id !== openTripId) return trip;
        const stops = rememberPendingStops(trip.items, items);
        return { ...trip, items: sortItineraryItems(stops) };
      }));
    }
    const stop = data.subscribeItems(openTripId, replaceItems, code => {
      replaceItems([], false);
      if (isTripAccessLost(code)) return;
      setToast('无法读取景点，请稍后重试');
    });
    return () => {
      stop();
      setSyncedItemsId('');
    };
  }, [data, openTripId, uid]);

  useEffect(() => {
    if (!data || !openTripId || !uid) return;
    const stop = data.subscribePolls(openTripId, (polls, synced) => {
      setSnapshot({ tripId: openTripId, polls, synced });
      if (synced) setPollError(undefined);
    }, code => !isTripAccessLost(code) && setPollError(`投票同步失败（${code}）`));
    return () => {
      stop();
      setSnapshot(undefined);
      setPollError(undefined);
    };
  }, [data, openTripId, uid]);

  const [memoSnapshot, setMemoSnapshot] = useState<{ tripId: string; uid: string; rows: MemoItem[] }>();
  useEffect(() => {
    if (!data || !openTripId || !uid) return;
    const stop = data.subscribeMemos(openTripId, uid, rows => {
      setMemoSnapshot({ tripId: openTripId, uid, rows });
    }, code => !isTripAccessLost(code) && setToast(`便签同步失败（${code}）`));
    return () => {
      stop();
      setMemoSnapshot(undefined);
    };
  }, [data, openTripId, uid]);
  const deskMemos = !isRealMode ? activeTrip?.memos.filter(m => currentMember && canReadMemo(m, currentMember.id)) ?? []
    : memoSnapshot?.tripId === openTripId && memoSnapshot.uid === uid ? memoSnapshot.rows : [];

  const updateActiveTrip = (updater: (trip: Trip) => Trip) => {
    setTrips((prev) =>
      prev.map((t) => (t.id === activeTrip?.id ? updater(t) : t))
    );
  };

  const copyTextSafely = async (text: string, successMessage: string | null, failureMessage?: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      if (failureMessage) {
        showToast(failureMessage);
        return false;
      }
    }
    if (successMessage) showToast(successMessage);
    return true;
  };

  const handleLogin = (method: 'google' | 'email') => {
    setIsLoggedIn(true);
    showToast(
      method === 'google'
        ? '已使用演示 Google 账号登录 Friplan 旅伴纪'
        : '已使用受邀邮箱进入演示手账'
    );
  };

  const handleSelectTrip = (tripId: string) => {
    if (isRealMode) {
      setShowCreateTrip(false);
      setOpeningId(tripId);
    } else setActiveTripId(tripId);
    setScreen('P2');
  };

  const handleCreateTrip = async (input: {
    title: string;
    destination: string;
    startDate: string;
    endDate: string;
    daysCount: number;
  }) => {
    if (isRealMode) {
      if (!data || !user || creating) return;
      setCreating(true);
      try {
        const id = await data.createTrip(user, input);
        handleSelectTrip(id);
        showToast(`已创建新行程「${input.title}」`);
      } catch {
        showToast('创建行程失败，请稍后重试');
      } finally {
        setCreating(false);
      }
      return;
    }
    setRole('organizer');
    const center = mockCityCenter(input.destination);
    const newTrip: Trip = {
      id: `trip-${Date.now()}`,
      title: input.title,
      destination: input.destination,
      startDate: input.startDate,
      endDate: input.endDate,
      daysCount: input.daysCount,
      countdownLabel: '新行程筹备中',
      isHistory: false, departed: [],
      status: 'active',
      coverImage: COVER_IMAGES.kyoto,
      albumUrl: 'https://drive.example.com/friplan/new-trip-album',
      albumLabel: `${input.title} · 团队网盘相册（外链）`,
      inviteCode: `FRI-${Math.floor(1000 + Math.random() * 9000)}`,
      members: [
        {
          id: 'm-xiaolin',
          name: '小林',
          role: 'organizer',
          avatarBg: '#C85A32',
          mockEmail: 'xiaolin.demo@friplan.example',
        },
        {
          id: 'm-amu',
          name: '阿木',
          role: 'friend',
          avatarBg: '#D98A3C',
          mockEmail: 'amu.demo@friplan.example',
        },
        {
          id: 'm-xiaoting',
          name: '晓婷',
          role: 'friend',
          avatarBg: '#5A7D66',
          mockEmail: 'xiaoting.demo@friplan.example',
        },
      ],
      items: center ? [
        {
          id: `item-init-${Date.now()}`,
          day: 1,
          time: '10:00',
          title: `${input.destination} 集合出发与首日早午餐`,
          location: `${input.destination} 老城中心`,
          description: '第一站集合碰头，顺便确认未来几天的慢节奏安排。',
          costAmount: 320,
          currency: 'CNY',
          ...center,
          category: '餐饮',
          addedBy: 'm-xiaolin',
          createdBy: '小林',
        },
      ] : [],
      polls: [],
      memos: [
        {
          id: `memo-init-${Date.now()}`,
          text: '确认机票与住宿入住时间',
          scope: 'public',
          doneBy: [],
          ownerMode: 'all', ownerIds: [], createdBy: 'm-xiaolin',
        },
      ],
    };

    setTrips((prev) => [newTrip, ...prev]);
    setActiveTripId(newTrip.id);
    setShowCreateTrip(false);
    setScreen('P2');
    showToast(`已创建新行程「${newTrip.title}」`);
  };

  if (data && user && hash.startsWith('#/join')) {
    return <data.JoinTripScreen key={hash} token={parseJoinHash(hash)} user={user} trips={trips}
      onClose={tripId => {
        history.replaceState(history.state, '', location.pathname + location.search);
        setHash('');
        if (tripId) handleSelectTrip(tripId);
        else setScreen('P2');
      }}
    />;
  }

  const overlays = <>
    {showCreateTrip && (
      <CreateTripModal
        creating={creating}
        onClose={() => setShowCreateTrip(false)}
        onCreate={handleCreateTrip}
      />
    )}

    {!isRealMode && showInviteJoin && (
      <InviteJoinModal
        onClose={() => setShowInviteJoin(false)}
        onConfirmJoin={() => {
          setRole('friend');
          setActiveTripId(INITIAL_TRIPS[0].id);
          setShowInviteJoin(false);
          setScreen('P2');
          showToast('已通过熟人邀请加入「葡萄牙里斯本之旅」（同行朋友身份）');
        }}
      />
    )}

    {/* Accessible Non-Blocking Toast Banner */}
    {(toast || pollError) && (
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] sm:max-w-md px-4 py-2.5 rounded-2xl bg-[#3B2E2A] text-[#FFFDF8] text-xs sm:text-sm font-medium shadow-xl border-2 border-[#FFFDF8] text-center"
      >
        {toast}
        {pollError && <div>{pollError}</div>}
      </div>
    )}
  </>;

  if (screen === 'P1' || screen === 'TRIPS') {
    return (
      <div className="min-h-screen text-[#3B2E2A]">
        <LoginTripListScreen
          isLoggedIn={isLoggedIn}
          role={role}
          trips={trips}
          onLogin={handleLogin}
          onLogout={() => setIsLoggedIn(false)}
          onChangeRole={(nextRole) => {
            setRole(nextRole);
            showToast(
              nextRole === 'organizer'
                ? '已切换体验身份：发起人（小林）'
                : '已切换体验身份：同行朋友（阿木）'
            );
          }}
          onSelectTrip={handleSelectTrip}
          onOpenCreateTrip={() => setShowCreateTrip(true)}
          onOpenInviteJoin={() => setShowInviteJoin(true)}
        />
        {overlays}
      </div>
    );
  }

  if (!selectedTrip || !activeTrip || !currentMember || !role) {
    return (
      <div className="desk-workspace text-[#3B2E2A]">
        <EmptyTravelDesk
          empty={shouldShowEmptyDesk(!isRealMode || tripLoad === 'ready', trips.length, openingId)}
          failed={tripLoad === 'error'}
          onCreate={() => setShowCreateTrip(true)}
        />
        {overlays}
      </div>
    );
  }

  const { restore } = itemModalState;
  const editingItem = !restore ? deskItems.find(item => item.id === itemModalState.editingItem?.id) : undefined;
  const canEditItem = !!editingItem && (editingItem.fromPollId
    ? canChangeAdoptedStop(activeTrip, editingItem, currentMember.id)
    : canManageItem(activeTrip, editingItem, currentMember.id));
  const showItemForm = screen === 'P2' && itemModalState.open &&
    (restore || itemModalState.mode === 'add' ? editable(activeTrip) : canEditItem);

  const handleUpdateTripMeta = async (patch: TripMetaUpdatePayload, confirmImpact?: ConfirmDateImpact) => {
    if (!canManageTrip) return;
    if (confirmImpact) {
      const impact = datesShrinkImpact(activeTrip, patch.startDate, patch.endDate);
      if (impact.moved && !confirmImpact(impact)) return;
    }
    if (isRealMode) {
      if (!data) return;
      try {
        await data.updateTripFields(activeTrip, patch);
        showToast('已更新旅行资料');
      } catch {
        showToast('更新行程失败，请稍后重试');
      }
      return;
    }
    updateActiveTrip((trip) => {
      if (!editable(trip)) return trip;
      const nextDest = patch.destination.trim() || trip.destination;
      return {
        ...trip,
        title: patch.title.trim() || trip.title,
        destination: nextDest,
        startDate: patch.startDate || trip.startDate,
        endDate: patch.endDate || trip.endDate,
        daysCount: Math.max(1, patch.daysCount),
      };
    });
    showToast(`已更新旅行资料并同步「${patch.destination}」手绘地图`);
  };

  const handlePollChange = (item: ItineraryItem, input: PollChangeInput) => {
    const pollId = item.fromPollId;
    if (!pollId || !currentMember || !canChangeAdoptedStop(activeTrip, item, currentMember.id)) return;
    const success = input.kind === 'cancel' ? '已放入「搁置的计划」' : '已修改此提议';
    if (input.kind === 'edit') {
      setItemModalState(s => ({ ...s, open: false }));
      if (input.day !== item.day) setMapDayFilter(input.day);
    }
    if (isRealMode) {
      data?.addPollChange(activeTrip.id, pollId, currentMember, input)
        .then(() => showToast(success))
        .catch(error => showToast(`提议操作失败（${error.code ?? 'unknown'}）`));
      return;
    }
    const now = Date.now();
    const change = { ...changeToDocData(currentMember, input), id: String(now), createdAt: now };
    updateActiveTrip(trip => ({
      ...trip,
      polls: trip.polls.map(poll => poll.id === pollId
        ? { ...poll, changes: [...(poll.changes ?? []), change] } : poll),
    }));
    showToast(success);
  };

  const handleSaveDirectItem = (
    payload: Omit<ItineraryItem, 'id' | 'createdBy'> & { id?: string }
  ) => {
    if (!editable(activeTrip)) return;
    const target = selectedTrip.items.find(item => item.id === payload.id);
    if (payload.id) {
      if (!target || target.fromPollId || !canManageItem(activeTrip, target, currentMember.id)) return;
      if (target.day !== payload.day) setMapDayFilter(payload.day);
    }
    if (isRealMode) {
      if (!data) return;
      setItemModalState(s => ({ ...s, open: false }));
      data.saveItem(activeTrip.id, payload, currentMember.id, target?.day)
        .then(() => showToast(payload.id ? '已更新日程详情' : '已添加景点'))
        .catch(() => showToast('保存景点失败，请稍后重试'));
      return;
    }
    updateActiveTrip((trip) => {
      if (!editable(trip)) return trip;
      if (payload.id) {
        return {
          ...trip,
          items: sortItineraryItems(
            trip.items.map((it) =>
              it.id === payload.id
                ? { ...it, ...payload, ...dayMoveFields(payload.day, it.day), id: it.id, createdBy: it.createdBy, addedBy: it.addedBy,
                    pendingNote: payload.confirmed === false ? payload.pendingNote : undefined,
                    wasPending: it.wasPending || it.confirmed === false }
                : it
            )
          ),
        };
      }
      const newItem: ItineraryItem = {
        ...payload,
        id: `item-${Date.now()}`,
        createdAt: Date.now(),
        addedBy: currentMember.id,
        createdBy: currentMember.name,
      };
      return {
        ...trip,
        items: sortItineraryItems([...trip.items, newItem]),
      };
    });
    setItemModalState((s) => ({ ...s, open: false }));
    showToast(payload.id ? '已更新日程详情' : `已添加「${payload.title}」至行程与预算`);
  };

  const handleSubmitPollProposal = (proposal: PollProposalPayload) => {
    if (!currentMember || !editable(activeTrip)) return;
    if (isRealMode) {
      if (!data) return;
      setItemModalState(s => ({ ...s, open: false }));
      data.createPoll(activeTrip.id, proposal, currentMember, activeTrip.members)
        .then(async pollId => {
          try {
            await data.castVote(activeTrip.id, pollId, currentMember.id, 'yes');
            showToast('已发起 24 小时投票，可在「备忘录」中查看');
          } catch {
            showToast('提议已创建，自动赞成失败，请在「备忘录」中投票');
          }
        })
        .catch(() => showToast('发起投票失败，请稍后重试'));
      return;
    }
    const now = Date.now();
    updateActiveTrip((trip) => {
      if (!editable(trip)) return trip;
      const poll = presentPoll({
        ...proposal,
        id: String(now),
        createdAt: now,
        memberCount: trip.members.length,
        proposerId: currentMember.id,
        proposerName: currentMember.name,
        votes: {},
        comments: [],
      }, now);
      const next = { ...trip, polls: [poll, ...trip.polls] };
      return applyPollVote(next, poll.id, currentMember.id, 'yes', now).trip;
    });
    setItemModalState((s) => ({ ...s, open: false }));
    showToast(`已发起 24 小时投票「${proposal.title}」，可在「备忘录」查看`);
  };

  const handleRestore = async (entry: ShelfEntry, payload: StopInput) => {
    if (!editable(activeTrip)) return;
    setItemModalState(s => ({ ...s, open: false }));
    const conflict = '已有人恢复了这个计划';
    if (!sections.some(section => section.entries.some(e => e.key === entry.key && e.group === entry.group))) {
      return showToast(conflict);
    }
    const vote = entry.group === 'voteFailed';
    try {
      if (vote) {
        const poll = { ...entry.poll, ...payload, id: entry.poll.id };
        if (isRealMode) {
          if (!data) return;
          const result = await data.revivePoll(activeTrip, poll, currentMember);
          if (!result) return showToast(conflict);
          if (result === 'auto-vote-failed') return showToast('提议已创建，自动赞成失败，请在「备忘录」中投票');
        } else {
          updateActiveTrip(trip => demoShelf.revivePoll(trip, poll, currentMember));
        }
      } else {
        const method = entry.item.fromPollId ? 'restorePollStop' : 'restoreItem';
        if (isRealMode) {
          if (!data) return;
          if (await data[method](activeTrip, entry, payload, currentMember.id) === false) return showToast(conflict);
        } else {
          updateActiveTrip(trip => demoShelf[method](trip, entry, payload, currentMember.id));
        }
      }
      showToast(vote ? isRealMode ? '已发起 24 小时投票，可在「备忘录」中查看'
        : `已发起 24 小时投票「${payload.title}」，可在「备忘录」查看` : '已恢复计划');
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (vote) return showToast('发起投票失败，请稍后重试');
      showToast(code === 'already-exists' || code === 'permission-denied' ? conflict : '恢复失败，请稍后重试');
    }
  };

  const handleDeleteItem = (itemId: string) => {
    const target = selectedTrip.items.find(item => item.id === itemId);
    if (!target || target.fromPollId || !canManageItem(activeTrip, target, currentMember.id)) return;
    if (isRealMode) {
      if (!data) return;
      data.shelveItem(activeTrip.id, itemId)
        .then(() => showToast('已放入「搁置的计划」'))
        .catch(() => showToast('删除景点失败，请稍后重试'));
      return;
    }
    updateActiveTrip((trip) => ({
      ...trip,
      items: trip.items.map(item => item.id === itemId ? { ...item, shelved: true } : item),
    }));
    showToast('已放入「搁置的计划」');
  };

  const handleSetDayPrimaryItem = (day: number, itemId: string) => {
    if (!currentMember) return;
    const target = selectedTrip.items.find((it) => it.id === itemId);
    if (!target || target.day !== day) return;
    const changes = dayPrimaryChanges(selectedTrip, target, currentMember.id);
    if (!changes) return;
    const success = `已将「${target.title}」设为 Day ${day} 全览地图主位置`;
    if (isRealMode) {
      if (!data) return;
      data.setDayPrimary(activeTrip.id, changes)
        .then(() => showToast(success))
        .catch(() => showToast('更新地图主位置失败，请稍后重试'));
      return;
    }
    updateActiveTrip((trip) => ({
      ...trip,
      items: trip.items.map((it) =>
        changes.some(change => change.id === it.id) ? { ...it, isDayPrimary: it.id === itemId } : it
      ),
    }));
    showToast(success);
  };

  const handleVote = (pollId: string, choice: 'yes' | 'no') => {
    if (!currentMember || !editable(activeTrip)) return;
    if (isRealMode) {
      const poll = activeTrip.polls.find(p => p.id === pollId);
      if (!data || !poll) return;
      const now = Date.now();
      if (evaluatePoll(poll, poll.votes, now).status !== 'active') {
        setPollClock(now);
        return;
      }
      data.castVote(activeTrip.id, pollId, currentMember.id, choice)
        .catch(() => showToast('投票失败，请稍后重试'));
      return;
    }
    const result = applyPollVote(activeTrip, pollId, currentMember.id, choice, Date.now());
    if (result.trip === activeTrip) {
      setPollClock(Date.now());
      return;
    }
    updateActiveTrip(() => result.trip);
    if (result.autoAdopted && result.adoptedTitle) {
      showToast(
        `已过半数赞成！「${result.adoptedTitle}」已自动采纳并加入地图与预算小票`
      );
    } else {
      showToast(choice === 'yes' ? '已投出赞成票' : '已投出反对票');
    }
  };

  const handleAddComment = (pollId: string, content: string) => {
    if (!currentMember || !editable(activeTrip)) return;
    if (isRealMode) {
      data?.addComment(activeTrip.id, pollId, currentMember, content)
        .catch(() => showToast('发送讨论失败，请稍后重试'));
      return;
    }
    updateActiveTrip((trip) => {
      if (!editable(trip)) return trip;
      return {
        ...trip,
        polls: trip.polls.map((poll) =>
          poll.id === pollId
            ? {
                ...poll,
                comments: [
                  ...poll.comments,
                  {
                    id: `cmt-${Date.now()}`,
                    authorId: currentMember.id,
                    authorName: currentMember.name,
                    content,
                    createdAt: '刚刚',
                  },
                ],
              }
            : poll
        ),
      };
    });
  };

  const memoWriteFailed = (error: unknown) => {
    const code = error instanceof Object && 'code' in error ? error.code : 'unknown';
    showToast(`便签操作失败（${code}）`);
  };

  const handleToggleMemo = (memo: MemoItem) => {
    if (!canTickMemo(activeTrip, memo, currentMember.id)) return;
    if (memo.derived && memo.createdBy) {
      const stop = pendingConfirmation(memo, deskItems, memo.createdBy, activeTrip.status);
      if (stop) handleSaveDirectItem(stop);
      return;
    }
    if (isRealMode) {
      if (!data || !uid) return;
      const done = !isMemoTickedByMember(memo, uid);
      const write = memo.scope === 'private'
        ? data.setPrivateMemoCompleted(activeTrip.id, memo.id, uid, done)
        : data.setMemoDone(activeTrip.id, memo.id, uid, done);
      write.catch(memoWriteFailed);
      return;
    }
    updateActiveTrip((trip) => {
      if (!editable(trip)) return trip;
      return {
        ...trip,
        memos: trip.memos.map((m) =>
          m.id === memo.id ? toggleMemoForMember(m, currentMember.id, trip.status) : m
        ),
      };
    });
  };

  const handleAddMemo = (
    scope: 'public' | 'private',
    text: string,
    owners: MemoOwners,
    reminderTime?: string
  ) => {
    if (!editable(activeTrip)) return;
    if (isRealMode) {
      if (!data || !uid) return;
      const write = scope === 'private'
        ? data.createPrivateMemo(activeTrip.id, { text, reminderTime }, uid)
        : data.createMemo(activeTrip.id, { text, reminderTime, ...owners }, uid);
      write.catch(memoWriteFailed);
      return;
    }
    updateActiveTrip((trip) => {
      if (!editable(trip)) return trip;
      return {
        ...trip,
        memos: [
          scope === 'public'
            ? {
                id: `memo-${Date.now()}`,
                createdAt: Date.now(),
                text,
                scope: 'public',
                doneBy: [],
                ...owners,
                createdBy: currentMember.id,
                reminderTime: reminderTime?.trim() || undefined,
              }
            : {
                id: `memo-${Date.now()}`,
                createdAt: Date.now(),
                text,
                scope: 'private',
                completed: false,
                ownerId: currentMember.id,
                assigneeId: currentMember.id,
                reminderTime: reminderTime?.trim() || undefined,
              },
          ...trip.memos,
        ],
      };
    });
    showToast(scope === 'public' ? '已贴上公开便利贴' : '已保存私密便利贴（仅自己可见）');
  };

  const handleDeleteMemo = (memo: MemoItem) => {
    if (!currentMember || !canDeleteMemo(memo, currentMember.id, activeTrip)) return;
    if (isRealMode) {
      if (!data || !uid) return;
      const write = memo.scope === 'private'
        ? data.deletePrivateMemo(activeTrip.id, memo.id, uid)
        : data.deleteMemo(activeTrip.id, memo.id);
      write.catch(memoWriteFailed);
      return;
    }
    updateActiveTrip(trip => ({
      ...trip,
      memos: trip.memos.filter(m => m.id !== memo.id || m.scope !== memo.scope),
    }));
  };

  const handleEditMemo = (memo: MemoItem, text: string) => {
    if (memo.scope !== 'public' || memo.derived || !canManageMemo(activeTrip, memo, currentMember.id)) return;
    if (text.length > 200) return showToast('便签不能超过 200 字');
    if (isRealMode) data?.editMemoText(activeTrip.id, memo.id, text).catch(memoWriteFailed);
    else updateActiveTrip(trip => ({
      ...trip, memos: trip.memos.map(m => m.scope === 'public' && m.id === memo.id ? { ...m, text } : m),
    }));
  };

  const handleAddCompanions = (people: PastCompanion[]) => {
    if (!isRealMode) updateActiveTrip(trip => addDemoCompanions(trip, people));
  };

  const removeLocalTrip = (tripId: string) => {
    setTrips(previous => deleteDemoTrip(previous, tripId));
    setActiveTripId(current => current === tripId ? trips.find(t => t.id !== current)?.id ?? '' : current);
  };

  const handleDeleteTrip = async (tripId: string) => {
    const trip = trips.find(t => t.id === tripId);
    if (!trip) return;
    const actor = ticketMember(trip, currentMember.id);
    if (!actor || !canDeleteFromTicket(trip, actor.role)) return;
    if (isRealMode) {
      if (!data || !uid) return;
      try {
        await data.deleteTrip(trip, uid);
      } catch (error) {
        showToast('删除未完成，请重试');
        throw error;
      }
    }
    removeLocalTrip(tripId);
  };

  const handleMemberAction = async (action: Member | 'delete' | 'leave') => {
    if (action === 'delete') return handleDeleteTrip(activeTrip.id);
    if (typeof action !== 'string') {
      if (role !== 'organizer' || !canRemoveMember(currentMember, activeTrip, action)) return;
      if (isRealMode) await data?.removeMember(activeTrip, action);
      else updateActiveTrip(trip => removeDemoMember(trip, action));
      return;
    }
    if (!canLeaveTrip(currentMember, activeTrip)) return;
    if (isRealMode) {
      if (!data || !uid) return;
      await data.leaveTrip(uid, activeTrip, currentMember.name, currentMember.avatarBg);
    }
    removeLocalTrip(activeTrip.id);
  };

  const handleShare = () => {
    if (data && isRealMode && activeTrip.isHistory && role === 'organizer') {
      // Don't overwrite a published trip with a partial first snapshot.
      if (syncedItemsId !== activeTrip.id || activeTrip.pollSync !== 'synced') {
        return showToast('行程尚未同步完成，请稍后重试');
      }
      data.publishShare(activeTrip, activeTrip.items)
        .then(() => showToast('已生成只读行程链接'))
        .catch(() => showToast('生成只读行程链接失败，请重试'));
    }
    setScreen('PURE_SHARE');
  };

  const handleConfirmLockTrip = async () => {
    if (!canManageTrip) return;
    if (isRealMode) {
      if (!data) return;
      setShowLockConfirm(false);
      try {
        await data.endTrip(activeTrip.id);
        showToast('旅程已结束，已保存为只读历史记录');
      } catch {
        showToast('结束旅程失败，请稍后重试');
      }
      return;
    }
    updateActiveTrip(endDemoTrip);
    setShowLockConfirm(false);
    showToast('旅程已结束，已保存为只读历史记录，所有编辑与投票已关闭');
  };

  const handleToggleRole = () => {
    if (!activeTrip.members.some(m => m.role !== role)) return showToast('暂无其他身份可切换');
    const next: UserRole = role === 'organizer' ? 'friend' : 'organizer';
    setRole(next);
    const nextMember =
      next === 'organizer'
        ? activeTrip.members.find((m) => m.role === 'organizer') ?? activeTrip.members[0]
        : activeTrip.members.find((m) => m.role === 'friend') ?? activeTrip.members[0];
    showToast(
      `已切换身份：${next === 'organizer' ? '发起人' : '同行朋友'}（${nextMember.name}）`
    );
  };

  return (
    <div className={`text-[#3B2E2A] ${screen === 'P2' ? 'desk-workspace' : 'min-h-screen'}`}>
      {screen === 'PURE_SHARE' && (
        <PureSharePreview
          data={buildPublicShare(activeTrip)}
          onBack={() => setScreen('P2')}
        />
      )}

      {screen === 'P2' && (
        <TravelDeskWorkspace
          key={activeTrip.id}
          trips={trips}
          onOpenTrip={handleSelectTrip}
          onMemberAction={handleMemberAction}
          onAddCompanions={handleAddCompanions}
          onDeleteTrip={handleDeleteTrip}
          onEditMemo={handleEditMemo}
          onShare={handleShare}
          trip={{
            ...activeTrip,
            items: deskItems,
            memos: [...deskMemos, ...pendingTodos(deskItems, activeTrip.members)],
          }}
          sections={sections} toast={toast}
          onRestore={entry => setItemModalState({
            open: true, mode: 'edit', restore: entry,
            // A revival uses the original proposal, even if the adopted stop was edited.
            editingItem: entry.group === 'voteFailed' ? buildAdoptedItem({ ...entry.poll, changes: [] }) : entry.item,
          })}
          itemForm={showItemForm ? {
            restoreGroup: restore?.group,
            mode: itemModalState.mode,
            initialItem: itemModalState.editingItem,
            initialPlace: itemModalState.initialPlace,
            initialDay: itemModalState.initialDay,
            onClose: () => setItemModalState(s => ({ ...s, open: false })),
            onDeleteItem: editingItem && !editingItem.fromPollId && canEditItem ? () => {
              setItemModalState(s => ({ ...s, open: false }));
              handleDeleteItem(editingItem.id);
            } : undefined,
            onSaveDirect: restore ? payload => handleRestore(restore, payload) : editingItem?.fromPollId
              ? payload => handlePollChange(editingItem, { ...payload, kind: 'edit' })
              : handleSaveDirectItem,
            onSubmitPoll: handleSubmitPollProposal,
          } : undefined}
          role={role}
          currentMember={currentMember}
          onBackToTrips={() => setScreen(isRealMode ? 'TRIPS' : 'P1')}
          onDemoLogout={() => {
            setIsLoggedIn(false);
            setScreen('P1');
          }}
          onToggleRole={handleToggleRole}
          onCopyInviteLink={link => copyTextSafely(link, null, '复制失败，请长按邀请链接手动复制')}
          onOpenAlbumNotice={() => setShowAlbumNotice(true)}
          onRequestLockTrip={() => setShowLockConfirm(true)}
          onOpenPureSharePreview={() => setScreen('PURE_SHARE')}
          onCopyPureShareLink={() =>
            copyTextSafely(
              `https://friplan.example/share/pure/${activeTrip.id}`,
              '已生成并复制纯行程只读分享链接（不含隐私数据）'
            )
          }
          onUpdateTripMeta={handleUpdateTripMeta}
          onOpenAddItem={(initialDay, initialPlace) =>
            setItemModalState({
              initialDay,
              initialPlace,
              open: true,
              mode: 'add',
              editingItem: null,
            })
          }
          onEditItem={(item) =>
            setItemModalState({
              open: true,
              mode: 'edit',
              editingItem: item,
            })
          }
          mapDayFilter={mapDayFilter}
          setMapDayFilter={setMapDayFilter}
          onCancelProposal={item => handlePollChange(item, { kind: 'cancel' })}
          onDeleteItem={handleDeleteItem}
          onSetDayPrimaryItem={handleSetDayPrimaryItem}
          onVote={handleVote}
          onAddComment={handleAddComment}
          onToggleMemo={handleToggleMemo}
          onAddMemo={handleAddMemo}
          onDeleteMemo={handleDeleteMemo}
        />
      )}

      {screen === 'P2' && showAlbumNotice && (
        <AlbumNoticeModal
          key={activeTrip.id}
          onSave={data && canManageTrip
            ? (url, label) => data.saveAlbum(activeTrip.id, url, label)
            : undefined}
          trip={activeTrip}
          onClose={() => setShowAlbumNotice(false)}
        />
      )}

      {canManageTrip && showLockConfirm && (
        <LockConfirmModal
          tripTitle={activeTrip.title}
          onClose={() => setShowLockConfirm(false)}
          onConfirm={handleConfirmLockTrip}
        />
      )}

      {overlays}
    </div>
  );
}
