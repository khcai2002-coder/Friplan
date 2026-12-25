import { costToDocData, type CostChange } from './firebase/costData';
import { buildAdoptedItem, canChangeAdoptedStop, evaluatePoll, mergeAdoptedItems, presentPoll, restorePoll } from './utils/polls';
import { isTripAccessLost } from './firebase/tripData';
import { dayMoveFields, type StopInput } from './firebase/itemData';
import { changeToDocData } from './firebase/pollData';
import type { PendingSearchPlace } from './components/desk/LiveMap';
import { buildPublicShare, canShareItinerary, parseShareHash } from './utils/publicShare';
import { visibleItems, type ShelfEntry } from './utils/shelf';
import { shelfSections } from './utils/shelfUi';
import * as demoShelf from './data/demoShelf';
import { addDemoCompanions, deleteDemoTrip, endDemoTrip } from './data/demoTrips';
import { canDeleteFromTicket, canEditTicketMeta, historyOrder, pickDeskTrip, pickTripAfterHistory, pickTripAfterRemoval, shortenDatesReady, ticketMember, ticketOrder, type PastCompanion } from './utils/ticket';
import React, { useEffect, useState } from 'react';
import type {
  ItineraryItem,
  Member,
  LocalPoll,
  PollChangeInput,
  ScreenId,
  MemoItem,
  MemoOwners,
  Trip,
} from './types/trip';
import {
  COVER_IMAGES,
  buildInitialTrips,
} from './data/mockTrips';
import {
  DEMO_SEED_KEY,
  commitDemoReseed,
  formatDemoSeedMarker,
  resolveDemoReseed,
  serializeDemoTrips,
  type SavedDemoTrip,
} from './utils/demoSeed';
import {
  applyPollVote,
  canDeleteMemo, canEditStop, canEndTrip, canLeaveTrip, canManageItem, canManageMemo, canRemoveMember,
  canTickMemo, editable, isHistoryTrip, removeDemoMember,
  dayPrimaryChanges,
  sortItineraryItems,
} from './utils/tripRules';
import { mockCityCenter } from './data/mockPlaces';
import { DeskModuleDrawers } from './components/desk/DeskModuleDrawers';
import type { BoardingMode, TicketActions } from './components/desk/drawers/BoardingPassDrawer';
import { LoginTripListScreen } from './components/LoginTripListScreen';
import { parseJoinHash } from './utils/invite';
import { rememberCurrency } from './utils/defaultCurrency';
import { pickInitialTripId, shouldShowEmptyDesk } from './utils/desk';
import { isRealMode } from './firebase/config';
import { useT } from './i18n';
import { DEFAULT_LOCALE, type Locale } from './i18n/locales';
import { useAuth } from './firebase/AuthProvider';
import { canReadMemo, isMemoTickedByMember, pendingConfirmation, pendingTodos, pendingUnconfirmation, rememberPendingStops, toggleMemoForMember } from './utils/todos';
import {
  EmptyTravelDesk,
  TravelDeskWorkspace,
  type PollProposalPayload,
  type TripMetaUpdatePayload,
} from './components/TravelDeskWorkspace';
import { PureSharePreview, SharedItinerary } from './components/PureSharePreview';
import {
  AlbumNoticeModal,
  LockConfirmModal,
} from './components/Modals';

const STORAGE_KEY = 'friplan_notebook_trips_v5';

type SavedTrip = SavedDemoTrip;

function normalizeTripData(trip: SavedTrip): Trip {
  const now = Date.now();
  // These demo stops predate the poll-<id> convention, including in old saves.
  const seededPolls = new Map([['lsb-3', 'poll-ramiro-adopted'], ['png-3', 'poll-png-done']]);
  return {
    ...trip,
    isHistory: isHistoryTrip(trip),
    costs: trip.costs ?? [],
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

function loadInitialTrips(readyLocale: Locale): { trips: Trip[]; seededLocale: Locale | null } {
  if (isRealMode) return { trips: [], seededLocale: null };
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { trips: buildInitialTrips().map(normalizeTripData), seededLocale: readyLocale };
    const parsed = JSON.parse(raw) as SavedTrip[];
    if (Array.isArray(parsed)) {
      return { trips: parsed.map(normalizeTripData), seededLocale: null };
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
  return { trips: buildInitialTrips().map(normalizeTripData), seededLocale: readyLocale };
}

function rememberStopCurrency({ costAmount, currency }: Pick<StopInput, 'costAmount' | 'currency'>) {
  if (costAmount > 0) rememberCurrency(currency);
}

export default function App({ data }: { data?: typeof import('./firebase/data') }) {
  const { t, locale, ready: localeReady } = useT(); // Recompute ticket order and formatted amounts when the language changes.
  const tRef = React.useRef(t);
  React.useLayoutEffect(() => { tRef.current = t; }, [t]);
  const { user } = useAuth();
  const uid = user?.uid;
  const autostart =
    !isRealMode &&
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('autostart') === '1';

  const [initialDemo] = useState(() => loadInitialTrips(localeReady ? locale : DEFAULT_LOCALE));
  const pendingSeed = React.useRef<{ kind: 'initial' | 'reseed'; locale: Locale; trips: Trip[] } | null>(
    initialDemo.seededLocale ? { kind: 'initial', locale: initialDemo.seededLocale, trips: initialDemo.trips } : null
  );
  const skipSaveTrips = React.useRef<Trip[] | null>(null);
  const [demoMe, setDemoMe] = useState(() => buildInitialTrips()[0].members[0]);
  const viewerId = uid ?? demoMe.id;
  const [boarding, setBoarding] = useState<BoardingMode>();
  const [storedTrips, setTrips] = useState<Trip[]>(initialDemo.trips);
  const [pollClock, setPollClock] = useState(Date.now);
  const trips = React.useMemo(() => storedTrips.filter(t => ticketMember(t, viewerId)).map(trip => {
    const isHistory = trip.isHistory || isHistoryTrip(trip, new Date(pollClock));
    return isHistory ? { ...trip, isHistory, countdownLabel: '旅程已结束' } : trip;
  }), [storedTrips, pollClock, viewerId]);
  // null keeps an intentionally empty desk stable across history-only snapshots.
  const [activeTripId, setActiveTripId] = useState<string | null>(() =>
    isRealMode ? '' : pickTripAfterHistory(trips, buildInitialTrips()[0].id, viewerId)?.id ?? null);
  const latestDesk = React.useRef({ trips, boarding });
  React.useLayoutEffect(() => {
    latestDesk.current = { trips, boarding };
  }, [trips, boarding]);
  const [openingId, setOpeningId] = useState('');
  const [tripLoad, setTripLoad] = useState<'loading' | 'ready' | 'error'>('loading');
  const [requestedScreen, setScreen] = useState<ScreenId>(autostart || uid ? 'P2' : 'P1');
  const [hash, setHash] = useState(() => isRealMode ? location.hash : '');

  useEffect(() => {
    if (!isRealMode) return;
    const onChange = () => setHash(location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const [mapDayFilter, setMapDayFilter] = useState<number | 'all'>('all');

  // Modals
  const [creating, setCreating] = useState(false);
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
      setActiveTripId(current => {
        if (current && incoming.some(t => t.id === current && ticketMember(t, uid))) return current;
        const available = ticketOrder(incoming, uid);
        if (current === '') return pickInitialTripId(available, remembered, activity) || (incoming.length ? null : '');
        return available[0]?.id ?? null;
      });
      setTrips(previous => {
        // Preserve the separate stop snapshot and local desk state.
        const local = new Map(previous.map(trip => [trip.id, trip]));
        return incoming.map(trip => {
          const old = local.get(trip.id);
          if (!old) return trip;
          const { items, costs, polls, dailyNotes } = old;
          return { ...trip, items, costs, polls, dailyNotes };
        });
      });
    }, () => {
      setTripLoad('error');
      setToast(tRef.current('app.loadTripsFailed'));
    }, id => {
      setOpeningId(current => current === id ? '' : current);
      cleanup();
    });
  }, [data, uid]);

  useEffect(() => {
    if (isRealMode) return;
    if (skipSaveTrips.current === storedTrips) {
      skipSaveTrips.current = null;
      return;
    }
    const pending = pendingSeed.current;
    pendingSeed.current = null;
    try {
      const serialized = serializeDemoTrips(storedTrips);
      if (pending && pending.trips === storedTrips && pending.kind === 'reseed') {
        const result = commitDemoReseed({
          readStorage: key => window.localStorage.getItem(key),
          writeStorage: (key, value) => window.localStorage.setItem(key, value),
          storageKey: STORAGE_KEY,
          locale: pending.locale,
          serialized,
        });
        if (result.status === 'skipped' && result.reloadTrips) {
          const reloaded = result.reloadTrips.map(normalizeTripData);
          skipSaveTrips.current = reloaded;
          setTrips(reloaded);
        }
        return;
      }
      window.localStorage.setItem(STORAGE_KEY, serialized);
      if (pending && pending.trips === storedTrips) {
        window.localStorage.setItem(DEMO_SEED_KEY, formatDemoSeedMarker(pending.locale, serialized));
      }
    } catch {
      // Ignore quota errors
    }
  }, [storedTrips]);

  useEffect(() => {
    if (isRealMode || !localeReady) return;
    const fresh = resolveDemoReseed({
      readStorage: key => window.localStorage.getItem(key),
      storageKey: STORAGE_KEY,
      buildFreshTrips: buildInitialTrips,
      normalizeTrips: list => list.map(normalizeTripData),
    });
    if (!fresh) return;
    pendingSeed.current = { kind: 'reseed', locale, trips: fresh };
    setTrips(fresh);
  }, [locale, localeReady, t]);

  const showToast = (msg: string) => {
    setToast(msg);
  };

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // A create/join can finish before its membership listener publishes the trip.
  const selectedTrip = openingId ? trips.find(t => t.id === openingId)
    : pickDeskTrip(trips, viewerId, activeTripId, boarding);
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
  const currentMember = activeTrip && ticketMember(activeTrip, viewerId);
  const role = currentMember?.role;
  const previewDenied = requestedScreen === 'PURE_SHARE' &&
    (!activeTrip || !role || !canShareItinerary(activeTrip, role));
  const screen = previewDenied || (isRealMode && uid && (!currentMember || requestedScreen === 'P1')) ? 'P2' : requestedScreen;
  const canManageTrip = screen === 'P2' && activeTrip && role && canEndTrip(role, activeTrip);

  const [syncedItemsId, setSyncedItemsId] = useState('');
  const [costsSyncedId, setCostsSyncedId] = useState('');
  const [costsRetry, setCostsRetry] = useState(0);
  const openTripId = isRealMode && activeTrip && currentMember && !hash.startsWith('#/join') ? activeTrip.id : '';
  useEffect(() => {
    if (!uid || !openTripId || boarding || activeTrip?.isHistory) return;
    try {
      window.localStorage.setItem(`friplan_last_trip:${uid}`, openTripId);
    } catch { /* Use membership timestamps when storage is unavailable. */ }
  }, [uid, openTripId, boarding, activeTrip?.isHistory]);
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
      setToast(tRef.current('app.loadStopsFailed'));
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
    }, code => !isTripAccessLost(code) && setPollError(tRef.current('app.pollSyncFailed', { code })));
    return () => {
      stop();
      setSnapshot(undefined);
      setPollError(undefined);
    };
  }, [data, openTripId, uid]);

  useEffect(() => {
    if (!data || !openTripId || !uid) return;
    let retryTimer: number | undefined;
    const replaceCosts = (costs: Trip['costs']) => setTrips(previous =>
      previous.map(trip => trip.id === openTripId ? { ...trip, costs } : trip));
    const stop = data.subscribeCosts(openTripId, (costs, serverConfirmed) => {
      replaceCosts(costs);
      setCostsSyncedId(serverConfirmed ? openTripId : '');
    }, code => {
      replaceCosts([]);
      setCostsSyncedId('');
      if (isTripAccessLost(code)) return;
      setToast(tRef.current('app.loadCostsFailed'));
      window.clearTimeout(retryTimer);
      retryTimer = window.setTimeout(() => setCostsRetry(count => count + 1), 5000);
    }, () => setCostsSyncedId(''));
    return () => {
      window.clearTimeout(retryTimer);
      stop();
      setCostsSyncedId('');
    };
  }, [data, openTripId, uid, costsRetry]);

  const [memoSnapshot, setMemoSnapshot] = useState<{ tripId: string; uid: string; rows: MemoItem[] }>();
  useEffect(() => {
    if (!data || !openTripId || !uid) return;
    const stop = data.subscribeMemos(openTripId, uid, rows => {
      setMemoSnapshot({ tripId: openTripId, uid, rows });
    }, code => !isTripAccessLost(code) && setToast(tRef.current('app.memoSyncFailed', { code })));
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

  async function handleCostChange(change: CostChange) {
    if (!activeTrip || !currentMember || !editable(activeTrip)) throw new Error(t('app.tripReadOnly'));
    const { id, costs } = activeTrip;
    const actor = currentMember.id;
    if (change.kind !== 'add') {
      const cost = costs.find(c => c.id === change.id);
      if (!cost || !canManageItem(activeTrip, cost, actor)) throw new Error(t('app.cannotEditCost'));
    }
    if (isRealMode) {
      if (!data || !uid) throw new Error(t('app.reloginRequired'));
      if (change.kind === 'add') return data.addCost(id, change.input, uid);
      if (change.kind === 'update') return data.updateCost(id, change.id, change.input);
      return data.deleteCost(id, change.id);
    }
    if (change.kind === 'add') {
      const now = Date.now();
      const cost = { id: `cost-${now}`, ...costToDocData(change.input, actor, now) };
      updateActiveTrip(t => ({ ...t, costs: [...t.costs, cost] }));
    } else {
      updateActiveTrip(t => ({ ...t, costs: change.kind === 'delete'
        ? t.costs.filter(c => c.id !== change.id)
        : t.costs.map(c => c.id === change.id ? { ...c, ...change.input } : c) }));
    }
  }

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
    setScreen('P2');
    showToast(
      t(method === 'google' ? 'app.demoGoogleLogin' : 'app.demoEmailLogin')
    );
  };

  const handleSelectTrip = (tripId: string) => {
    if (isRealMode) {
      setOpeningId(tripId);
    } else setActiveTripId(tripId);
    setScreen('P2');
  };

  const openBoarding = (history: boolean, fromFolder = false) => {
    setBoarding({ history, create: !history && !fromFolder && !ticketOrder(trips, viewerId).length });
  };

  const clearStamp = React.useCallback(() => {
    setBoarding(current => current?.stampId ? { ...current, stampId: undefined } : current);
  }, []);

  const me: Member = currentMember ?? (user
    ? { id: user.uid, name: user.displayName || t('ticket.organizer'), role: 'organizer', avatarBg: '#C85A32', mockEmail: '' }
    : demoMe);

  const handleAddCompanions = async (people: PastCompanion[], tripId = activeTrip?.id): Promise<void> => {
    if (!isRealMode) {
      setTrips(previous => previous.map(t => t.id === tripId ? addDemoCompanions(t, people) : t));
      return;
    }
    const result = data && tripId
      ? await data.addCompanions({ id: tripId }, people).catch(() => null)
      : null;
    if (result && !result.failed) return;
    const message = result?.added ? t('app.addCompanionsPartialFailed', { count: result.failed }) : t('ticket.addCompanionFailed');
    showToast(message);
    throw new Error(message);
  };

  const handleCreateTrip = async (input: Omit<TripMetaUpdatePayload, 'members'>) => {
    if (isRealMode) {
      if (!data || !user || creating) return;
      setCreating(true);
      try {
        const id = await data.createTrip(user, input);
        handleSelectTrip(id);
        setBoarding({ history: isHistoryTrip({ ...input, status: 'active' }) });
        return id;
      } catch {
        showToast(t('app.createTripFailed'));
        return;
      } finally {
        setCreating(false);
      }
    }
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
      members: [{ ...me, role: 'organizer' }],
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
          addedBy: me.id,
          createdBy: me.name,
        },
      ] : [],
      costs: [],
      polls: [],
      memos: [
        {
          id: `memo-init-${Date.now()}`,
          text: '确认机票与住宿入住时间',
          scope: 'public',
          doneBy: [],
          ownerMode: 'all', ownerIds: [], createdBy: me.id,
        },
      ],
    };

    setTrips(prev => [newTrip, ...prev]);
    handleSelectTrip(newTrip.id);
    setBoarding({ history: isHistoryTrip(newTrip) });
    showToast(t('ticket.tripAdded'));
    return newTrip.id;
  };

  const shareId = parseShareHash(hash);
  if (shareId) return <SharedItinerary key={shareId} tripId={shareId} onBack={() => {
    history.replaceState(history.state, '', location.pathname + location.search);
    setHash('');
  }} />;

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

  const logout = () => setScreen('P1');
  const overlays = (actions?: TicketActions) => <React.Fragment key="overlays">
    {boarding && screen === 'P2' && <DeskModuleDrawers key="boarding" activeDrawer="boarding"
      mode={boarding} deskId={activeTripId} trips={trips} actions={actions} currentMember={me} creating={creating}
      openingId={openingId} toast={toast || pollError || null} onToast={showToast} onAddCompanions={handleAddCompanions}
      onBrowse={(frontId, afterRemoval) => setBoarding(current => current && { ...current, frontId, afterRemoval })}
      onChoose={id => { setActiveTripId(id); setBoarding(undefined); }}
      onCreateTrip={handleCreateTrip} onClose={() => setBoarding(undefined)} onStampFinish={clearStamp} />}
    {/* Accessible Non-Blocking Toast Banner */}
    {!boarding && (toast || pollError) && (
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 left-1/2 -translate-x-1/2 z-50 max-w-[92vw] sm:max-w-md px-4 py-2.5 rounded-2xl bg-[#3B2E2A] text-[#FFFDF8] text-xs sm:text-sm font-medium shadow-xl border-2 border-[#FFFDF8] text-center"
      >
        {toast}
        {pollError && <div>{pollError}</div>}
      </div>
    )}
  </React.Fragment>;

  if (screen === 'P1') {
    return <div className="min-h-[calc(100vh-var(--test-banner-h,0px))] text-[#3B2E2A]">
      <LoginTripListScreen onLogin={handleLogin} />
      {overlays()}
    </div>;
  }

  if (!selectedTrip || !activeTrip || !currentMember || !role) {
    return (
      <div className="desk-workspace text-[#3B2E2A]">
        <EmptyTravelDesk
          empty={shouldShowEmptyDesk(!isRealMode || tripLoad === 'ready', activeTripId === null ? 0 : trips.length, openingId)}
          historyCount={historyOrder(trips, viewerId).length} onHistory={() => openBoarding(true, true)}
          failed={tripLoad === 'error'}
          onCreate={() => openBoarding(false)} boarding={!!boarding} onDemoLogout={logout}
        />
        {overlays()}
      </div>
    );
  }

  const { restore } = itemModalState;
  const editingItem = !restore ? deskItems.find(item => item.id === itemModalState.editingItem?.id) : undefined;
  const canEditItem = !!editingItem && canEditStop(activeTrip, editingItem, currentMember.id);
  const showItemForm = screen === 'P2' && itemModalState.open &&
    (restore || itemModalState.mode === 'add' ? editable(activeTrip) : canEditItem);

  const handleUpdateTripMeta = async (patch: TripMetaUpdatePayload) => {
    if (!canManageTrip) return false;
    if (isRealMode) {
      if (!data) return false;
      try {
        await data.updateTripFields(activeTrip, patch);
        return true;
      } catch {
        showToast(t('app.updateTripFailed'));
        return false;
      }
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
    return true;
  };

  const handlePollChange = (item: ItineraryItem, input: PollChangeInput) => {
    const pollId = item.fromPollId;
    if (!pollId || !currentMember || !canChangeAdoptedStop(activeTrip, item, currentMember.id)) return;
    const onSuccess = () => {
      if (input.kind === 'edit') rememberStopCurrency(input);
      showToast(t(input.kind === 'cancel' ? 'app.movedToShelf' : 'app.proposalUpdated'));
    };
    if (input.kind === 'edit') {
      setItemModalState(s => ({ ...s, open: false }));
      if (input.day !== item.day) setMapDayFilter(input.day);
    }
    if (isRealMode) {
      data?.addPollChange(activeTrip.id, pollId, currentMember, input)
        .then(onSuccess)
        .catch(error => showToast(t('app.proposalActionFailed', { code: error.code ?? 'unknown' })));
      return;
    }
    const now = Date.now();
    const change = { ...changeToDocData(currentMember, input), id: String(now), createdAt: now };
    updateActiveTrip(trip => ({
      ...trip,
      polls: trip.polls.map(poll => poll.id === pollId
        ? { ...poll, changes: [...(poll.changes ?? []), change] } : poll),
    }));
    onSuccess();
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
        .then(() => {
          rememberStopCurrency(payload);
          showToast(t(payload.id ? 'app.stopUpdated' : 'app.stopAdded'));
        })
        .catch(() => showToast(t('app.saveStopFailed')));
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
    rememberStopCurrency(payload);
    showToast(payload.id ? t('app.stopUpdated') : t('app.stopAddedDemo', { title: payload.title }));
  };

  const handleSubmitPollProposal = (proposal: PollProposalPayload) => {
    if (!currentMember || !editable(activeTrip)) return;
    if (isRealMode) {
      if (!data) return;
      setItemModalState(s => ({ ...s, open: false }));
      data.createPoll(activeTrip.id, proposal, currentMember, activeTrip.members)
        .then(async pollId => {
          rememberStopCurrency(proposal);
          try {
            await data.castVote(activeTrip.id, pollId, currentMember.id, 'yes');
            showToast(t('app.pollCreated'));
          } catch {
            showToast(t('app.pollAutoVoteFailed'));
          }
        })
        .catch(() => showToast(t('app.pollCreateFailed')));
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
    rememberStopCurrency(proposal);
    showToast(t('app.pollCreatedDemo', { title: proposal.title }));
  };

  const handleRestore = async (entry: ShelfEntry, payload: StopInput) => {
    if (!editable(activeTrip)) return;
    setItemModalState(s => ({ ...s, open: false }));
    const conflict = t('app.alreadyRestored');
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
          if (result === 'auto-vote-failed') {
            rememberStopCurrency(payload);
            return showToast(t('app.pollAutoVoteFailed'));
          }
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
      rememberStopCurrency(payload);
      showToast(vote ? isRealMode ? t('app.pollCreated')
        : t('app.pollCreatedDemo', { title: payload.title }) : t('app.planRestored'));
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (vote) return showToast(t('app.pollCreateFailed'));
      showToast(code === 'already-exists' || code === 'permission-denied' ? conflict : t('app.restoreFailed'));
    }
  };

  const handleDeleteItem = (itemId: string) => {
    const target = selectedTrip.items.find(item => item.id === itemId);
    if (!target || target.fromPollId || !canManageItem(activeTrip, target, currentMember.id)) return;
    if (isRealMode) {
      if (!data) return;
      data.shelveItem(activeTrip.id, itemId)
        .then(() => showToast(t('app.movedToShelf')))
        .catch(() => showToast(t('app.deleteStopFailed')));
      return;
    }
    updateActiveTrip((trip) => ({
      ...trip,
      items: trip.items.map(item => item.id === itemId ? { ...item, shelved: true } : item),
    }));
    showToast(t('app.movedToShelf'));
  };

  const handleSetDayPrimaryItem = (day: number, itemId: string) => {
    if (!currentMember) return;
    const target = selectedTrip.items.find((it) => it.id === itemId);
    if (!target || target.day !== day) return;
    const changes = dayPrimaryChanges(selectedTrip, target, currentMember.id);
    if (!changes) return;
    const success = t('app.dayPrimarySet', { title: target.title, day });
    if (isRealMode) {
      if (!data) return;
      data.setDayPrimary(activeTrip.id, changes)
        .then(() => showToast(success))
        .catch(() => showToast(t('app.dayPrimaryFailed')));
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
        .catch(() => showToast(t('app.voteFailed')));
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
        t('app.pollAutoAdopted', { title: result.adoptedTitle })
      );
    } else {
      showToast(t(choice === 'yes' ? 'app.votedYes' : 'app.votedNo'));
    }
  };

  const handleAddComment = (pollId: string, content: string) => {
    if (!currentMember || !editable(activeTrip)) return;
    if (isRealMode) {
      data?.addComment(activeTrip.id, pollId, currentMember, content)
        .catch(() => showToast(t('app.commentFailed')));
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
    const code = error instanceof Object && 'code' in error ? String(error.code) : 'unknown';
    showToast(t('app.memoActionFailed', { code }));
  };

  const handleToggleMemo = (memo: MemoItem) => {
    if (!canTickMemo(activeTrip, memo, currentMember.id)) return;
    if (memo.derived && memo.createdBy) {
      const stop = memo.doneBy?.includes(memo.createdBy)
        ? pendingUnconfirmation(memo, deskItems, memo.createdBy, activeTrip.status)
        : pendingConfirmation(memo, deskItems, memo.createdBy, activeTrip.status);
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
    showToast(t(scope === 'public' ? 'app.publicMemoAdded' : 'app.privateMemoAdded'));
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
    if (text.length > 200) return showToast(t('app.memoTooLong'));
    if (isRealMode) data?.editMemoText(activeTrip.id, memo.id, text).catch(memoWriteFailed);
    else updateActiveTrip(trip => ({
      ...trip, memos: trip.memos.map(m => m.scope === 'public' && m.id === memo.id ? { ...m, text } : m),
    }));
  };

  const selectAfterRemoval = (tripId: string) => {
    setOpeningId(current => current === tripId ? '' : current);
    // A browsed ticket can be removed without removing the underlying desk.
    const latest = latestDesk.current;
    setActiveTripId(current => current === tripId
      ? pickTripAfterRemoval(latest.trips, tripId, viewerId, current, !!latest.boarding?.history)
      : current);
  };

  const handleDeleteTrip = async (tripId: string) => {
    const trip = trips.find(t => t.id === tripId);
    if (!trip) throw new Error(t('app.tripNotFound'));
    const actor = ticketMember(trip, currentMember.id);
    if (!actor || !canDeleteFromTicket(trip, actor.role)) throw new Error(t('app.cannotDeleteTrip'));
    if (isRealMode) {
      if (!data || !uid) throw new Error(t('app.cannotDeleteTrip'));
      await data.deleteTrip(trip, uid);
    }
    setTrips(previous => deleteDemoTrip(previous, tripId));
    selectAfterRemoval(tripId);
  };

  const handleMemberAction = async (action: Member | 'leave') => {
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
      setTrips(previous => deleteDemoTrip(previous, activeTrip.id));
    } else {
      updateActiveTrip(trip => removeDemoMember(trip, currentMember));
    }
    selectAfterRemoval(activeTrip.id);
  };

  const handleAllowRejoin = async (targetUid: string) => {
    if (!isRealMode || !data || !uid || targetUid === uid || !canEditTicketMeta(activeTrip, role)) {
      throw new Error(t('ticket.letBackFailed'));
    }
    await data.allowRejoin(activeTrip, targetUid);
  };

  const copyPureShareLink = async () => {
    if (!canShareItinerary(activeTrip, role)) return;
    let link = `https://friplan.example/share/pure/${activeTrip.id}`;
    if (isRealMode) {
      if (!data || !activeTrip.isHistory || role !== 'organizer') return;
      // Don't overwrite a published trip with a partial first snapshot.
      if (syncedItemsId !== activeTrip.id || activeTrip.pollSync !== 'synced') {
        showToast(t('ticket.syncingRetry'));
        return;
      }
      try {
        await data.publishShare(activeTrip, activeTrip.items);
      } catch {
        showToast(t('app.publishShareFailed'));
        return;
      }
      link = new URL(import.meta.env.BASE_URL, location.href).href + '#/share/' + activeTrip.id;
    }
    await copyTextSafely(link, t('app.shareLinkCopied'), t('app.copyShareLinkFailed'));
    return link;
  };

  const handleConfirmLockTrip = async () => {
    if (!canManageTrip) return;
    setShowLockConfirm(false);
    if (isRealMode) {
      if (!data) return;
      try {
        await data.endTrip(activeTrip.id);
      } catch {
        return showToast(t('app.endTripFailed'));
      }
    }
    // Reflect a confirmed end even if the membership listener hasn't published it yet.
    updateActiveTrip(endDemoTrip);
    handleSelectTrip(activeTrip.id);
    setBoarding({ history: true, stampId: activeTrip.id });
  };

  const handleToggleRole = () => {
    const next = activeTrip.members.find(m => m.role !== role);
    if (!next) return showToast(t('app.noOtherRole'));
    setDemoMe(next);
    showToast(t(next.role === 'organizer' ? 'app.switchedToOrganizer' : 'app.switchedToFriend', { name: next.name }));
  };

  return (
    <div className={`text-[#3B2E2A] ${screen === 'P2' ? 'desk-workspace' : 'min-h-[calc(100vh-var(--test-banner-h,0px))]'}`}>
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
          boarding={!!boarding}
          onBoarding={openBoarding}
          onCostChange={handleCostChange}
          onEditMemo={handleEditMemo}
          onShare={() => setScreen('PURE_SHARE')}
          onCopyPureShareLink={copyPureShareLink}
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
          onDemoLogout={logout}
          onToggleRole={handleToggleRole}
          onCopyInviteLink={link => copyTextSafely(link, null, t('app.copyInviteLinkFailed'))}
          onRequestLockTrip={() => setShowLockConfirm(true)}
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

      {overlays({
        trip: activeTrip,
        onToggleRole: handleToggleRole,
        onMemberAction: handleMemberAction,
        onAllowRejoin: isRealMode && data ? handleAllowRejoin : undefined,
        stopsReady: shortenDatesReady({
          isRealMode,
          tripId: activeTrip.id,
          syncedItemsId,
          costsSyncedId,
          pollSync: activeTrip.pollSync,
        }),
        onDeleteTrip: handleDeleteTrip,
        onOpenAlbumNotice: () => setShowAlbumNotice(true),
        onUpdateTripMeta: handleUpdateTripMeta,
      })}
    </div>
  );
}
