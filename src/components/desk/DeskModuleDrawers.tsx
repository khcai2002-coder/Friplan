import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Calendar,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Eye,
  EyeOff,
  FolderOpen,
  Lock,
  MapPin,
  MessageCircle,
  NotebookPen,
  Pencil,
  Plane,
  Plus,
  Send,
  Star,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  Vote,
  X,
} from 'lucide-react';
import type {
  ItineraryCategory,
  ItineraryItem,
  Member,
  Trip,
  UserRole,
} from '../../types/trip';
import { DESTINATION_PRESETS } from '../../data/mockTrips';
import {
  aggregateReceiptByCategory,
  calculateTripDaysInclusive,
  canEditTimelineItem,
  formatCurrencyAmount,
  formatPublicMemoProgress,
  getMajorityThreshold,
  getPublicMemoDoneMembers,
  isMemoTickedByMember,
  isPublicMemoFullyDone,
  sortItineraryItems,
} from '../../utils/tripRules';
import {
  formatBoardingPassDate,
  generateBarcodeBars,
  getTicketCountryMeta,
} from '../../utils/tripTicketMeta';
import { resolveItineraryIcon } from '../ItineraryIcons';
import type { PendingSearchPlace } from './FoldedParchmentMap';
import type {
  PollProposalPayload,
  TripMetaUpdatePayload,
} from '../TravelDeskWorkspace';

export type DeskDrawerType = 'boarding' | 'receipt' | 'memo' | 'planner' | null;

const PLAN_CATEGORIES: ItineraryCategory[] = [
  '景点',
  '餐饮',
  '咖啡馆',
  '交通',
  '购物',
  '住宿',
  '活动',
  '机场',
  '其他',
];

const PLAN_CURRENCIES = ['EUR', 'CNY', 'JPY', 'MYR', 'USD'] as const;

const MEMBER_AVATAR_COLORS = [
  '#B85E47',
  '#C98B4B',
  '#5C7756',
  '#6B584C',
  '#4C6D73',
  '#9B6B56',
];

function inferCategoryFromIcon(icon?: PendingSearchPlace['icon']): ItineraryCategory {
  switch (icon) {
    case 'plane':
      return '机场';
    case 'bed':
      return '住宿';
    case 'utensils':
      return '餐饮';
    case 'coffee':
      return '咖啡馆';
    case 'train':
      return '交通';
    case 'shopping':
      return '购物';
    case 'compass':
      return '活动';
    case 'camera':
    case 'ticket':
      return '景点';
    default:
      return '景点';
  }
}

interface DeskModuleDrawersProps {
  activeDrawer: DeskDrawerType;
  plannerInitialMode?: 'schedule' | 'polls';
  pendingSearchPlace?: PendingSearchPlace | null;
  onClearPendingSearchPlace?: () => void;
  trip: Trip;
  role: UserRole;
  currentMember: Member;
  mapDayFilter: number | 'all';
  onChangeMapDayFilter: (day: number | 'all') => void;
  onClose: () => void;
  onBackToTrips: () => void;
  onToggleRole: () => void;
  onCopyInviteLink: () => void;
  onOpenAlbumNotice: () => void;
  onRequestLockTrip: () => void;
  onOpenPureSharePreview: () => void;
  onCopyPureShareLink: () => void;
  onUpdateTripMeta: (patch: TripMetaUpdatePayload) => void;
  onOpenAddItem: () => void;
  onSaveDirectItem: (
    payload: Omit<ItineraryItem, 'id' | 'createdBy'> & { id?: string }
  ) => void;
  onSubmitPollProposal: (proposal: PollProposalPayload) => void;
  onEditItem: (item: ItineraryItem) => void;
  onToggleItemCompleted: (itemId: string) => void;
  onSetDayPrimaryItem: (day: number, itemId: string) => void;
  onUpdateDailyNote: (day: number, note: string) => void;
  onFocusMapItem: (itemId: string, day: number) => void;
  onOpenNewPoll: () => void;
  onVote: (pollId: string, choice: 'yes' | 'no') => void;
  onAddComment: (pollId: string, content: string) => void;
  onToggleMemo: (memoId: string) => void;
  onAddMemo: (
    scope: 'public' | 'private',
    text: string,
    assigneeId?: string,
    reminderTime?: string
  ) => void;
  onDeletePrivateMemo: (memoId: string) => void;
}

function getOriginAnimationClass(drawer: DeskDrawerType): string {
  switch (drawer) {
    case 'boarding':
      return 'animate-mobile-sheet-up lg:animate-desk-zoom-tl';
    case 'receipt':
      return 'animate-mobile-sheet-up lg:animate-desk-zoom-bl';
    case 'memo':
      return 'animate-mobile-sheet-up lg:animate-desk-zoom-tr';
    case 'planner':
      return 'animate-mobile-sheet-up lg:animate-desk-zoom-br';
    default:
      return '';
  }
}

function formatDayShortDate(startDate: string, day: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(startDate);
  if (!match) return `Day ${day}`;
  const d = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + (day - 1))
  );
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${mm}.${dd}`;
}

export function DeskModuleDrawers({
  activeDrawer,
  plannerInitialMode = 'schedule',
  pendingSearchPlace = null,
  onClearPendingSearchPlace,
  trip,
  role,
  currentMember,
  mapDayFilter,
  onChangeMapDayFilter,
  onClose,
  onBackToTrips,
  onToggleRole,
  onCopyInviteLink,
  onOpenAlbumNotice,
  onRequestLockTrip,
  onOpenPureSharePreview,
  onCopyPureShareLink,
  onUpdateTripMeta,
  onOpenAddItem,
  onSaveDirectItem,
  onSubmitPollProposal,
  onEditItem,
  onToggleItemCompleted,
  onSetDayPrimaryItem,
  onUpdateDailyNote,
  onFocusMapItem,
  onOpenNewPoll,
  onVote,
  onAddComment,
  onToggleMemo,
  onAddMemo,
  onDeletePrivateMemo,
}: DeskModuleDrawersProps) {
  // Boarding Pass inline trip meta editor states
  const [editingTripMeta, setEditingTripMeta] = useState(false);
  const [draftTitle, setDraftTitle] = useState(trip.title);
  const [draftDestination, setDraftDestination] = useState(trip.destination);
  const [draftStartDate, setDraftStartDate] = useState(trip.startDate);
  const [draftEndDate, setDraftEndDate] = useState(trip.endDate);
  const [draftMembers, setDraftMembers] = useState<Member[]>(trip.members);
  const [newMemberName, setNewMemberName] = useState('');

  // Receipt states
  const [receiptCurrency, setReceiptCurrency] = useState<string | undefined>(
    undefined
  );
  const [receiptDayFilter, setReceiptDayFilter] = useState<number | 'all'>('all');

  // Memo add bar states
  const [newMemoScope, setNewMemoScope] = useState<'public' | 'private'>('public');
  const [newMemoText, setNewMemoText] = useState('');
  const [newMemoAssigneeId, setNewMemoAssigneeId] = useState<string>(currentMember.id);
  const [newMemoReminder, setNewMemoReminder] = useState('');

  // Planner notebook states
  const [plannerMode, setPlannerMode] = useState<'schedule' | 'polls'>(
    plannerInitialMode
  );
  const [notebookDay, setNotebookDay] = useState<number>(
    mapDayFilter === 'all' ? 1 : mapDayFilter
  );
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});

  // Notebook inline Plan Setup form state (when triggered from Map Location Search)
  const [planTitle, setPlanTitle] = useState('');
  const [planLocation, setPlanLocation] = useState('');
  const [planDay, setPlanDay] = useState<number>(1);
  const [planTime, setPlanTime] = useState('14:00');
  const [planCategory, setPlanCategory] = useState<ItineraryCategory>('景点');
  const [planCost, setPlanCost] = useState('0');
  const [planCurrency, setPlanCurrency] = useState('EUR');
  const [planConfirmed, setPlanConfirmed] = useState(true);
  const [planNote, setPlanNote] = useState('');

  useEffect(() => {
    setDraftTitle(trip.title);
    setDraftDestination(trip.destination);
    setDraftStartDate(trip.startDate);
    setDraftEndDate(trip.endDate);
    setDraftMembers(trip.members);
    setNewMemberName('');
    setEditingTripMeta(false);
  }, [trip.id, trip.title, trip.destination, trip.startDate, trip.endDate, trip.members, activeDrawer]);

  useEffect(() => {
    setPlannerMode(plannerInitialMode);
  }, [plannerInitialMode, activeDrawer]);

  useEffect(() => {
    if (mapDayFilter !== 'all') {
      setNotebookDay(mapDayFilter);
    }
  }, [mapDayFilter]);

  useEffect(() => {
    if (!pendingSearchPlace) return;
    const defaultCurr =
      DESTINATION_PRESETS.find((p) =>
        trip.destination.includes(p.city) || trip.destination.includes(p.country)
      )?.defaultCurrency ??
      trip.items[0]?.currency ??
      'EUR';
    const targetDay = mapDayFilter === 'all' ? notebookDay : mapDayFilter;
    setPlanTitle(pendingSearchPlace.name);
    setPlanLocation(pendingSearchPlace.area);
    setPlanDay(targetDay);
    setPlanTime('14:30');
    setPlanCategory(inferCategoryFromIcon(pendingSearchPlace.icon));
    setPlanCost('120');
    setPlanCurrency(defaultCurr);
    setPlanConfirmed(true);
    setPlanNote('');
    setPlannerMode('schedule');
  }, [pendingSearchPlace, trip.destination, trip.items, mapDayFilter, notebookDay]);

  useEffect(() => {
    setNewMemoAssigneeId(currentMember.id);
  }, [currentMember.id]);

  useEffect(() => {
    if (!activeDrawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDrawer, onClose]);

  const isLocked = trip.status === 'locked';
  const canEdit = canEditTimelineItem(role, trip.status);

  const meta = getTicketCountryMeta(trip.destination);
  const startParts = formatBoardingPassDate(trip.startDate);
  const endParts = formatBoardingPassDate(trip.endDate);
  const barcodeBars = useMemo(
    () => generateBarcodeBars(`${trip.id}-${trip.inviteCode}`, 180),
    [trip.id, trip.inviteCode]
  );

  const availableDays = useMemo(() => {
    const count = Math.max(trip.daysCount, ...trip.items.map((i) => i.day), 1);
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [trip.daysCount, trip.items]);

  const receiptSummary = useMemo(
    () =>
      aggregateReceiptByCategory(
        trip.items,
        trip.members.length,
        receiptCurrency,
        receiptDayFilter
      ),
    [trip.items, trip.members.length, receiptCurrency, receiptDayFilter]
  );

  const receiptFilteredItems = useMemo(() => {
    const sorted = sortItineraryItems(trip.items);
    return receiptDayFilter === 'all'
      ? sorted
      : sorted.filter((it) => it.day === receiptDayFilter);
  }, [trip.items, receiptDayFilter]);

  const dayScheduleItems = useMemo(
    () => sortItineraryItems(trip.items).filter((it) => it.day === notebookDay),
    [trip.items, notebookDay]
  );

  const primaryDayItemId = useMemo(() => {
    if (dayScheduleItems.length === 0) return null;
    const explicit = dayScheduleItems.find((it) => it.isDayPrimary);
    return (explicit ?? dayScheduleItems[0]).id;
  }, [dayScheduleItems]);

  const activePolls = trip.polls.filter((p) => p.status === 'active');
  const endedPolls = trip.polls.filter((p) => p.status !== 'active');
  const majorityThreshold = getMajorityThreshold(trip.members.length);

  if (!activeDrawer) return null;

  const publicPendingMemos = trip.memos.filter(
    (m) => m.scope === 'public' && !isPublicMemoFullyDone(m, trip.members)
  );
  const publicDoneMemos = trip.memos.filter(
    (m) => m.scope === 'public' && isPublicMemoFullyDone(m, trip.members)
  );
  const privateMemos = trip.memos.filter(
    (m) => m.scope === 'private' && m.ownerId === currentMember.id
  );

  const resolveMember = (id?: string, name?: string) => {
    if (id) {
      const m = trip.members.find((x) => x.id === id);
      if (m) return m;
    }
    if (name) {
      const m = trip.members.find((x) => x.name === name);
      if (m) return m;
    }
    return null;
  };

  const handleFlipDay = (nextDay: number) => {
    const clamped = Math.max(1, Math.min(availableDays.length, nextDay));
    setNotebookDay(clamped);
    onChangeMapDayFilter(clamped);
  };

  const handleCreateMemo = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newMemoText.trim();
    if (!cleaned || isLocked) return;
    onAddMemo(
      newMemoScope,
      cleaned,
      newMemoScope === 'public' ? newMemoAssigneeId : currentMember.id,
      newMemoReminder.trim() || undefined
    );
    setNewMemoText('');
    setNewMemoReminder('');
  };

  const originAnim = getOriginAnimationClass(activeDrawer);
  const previewDraftMeta = getTicketCountryMeta(draftDestination || trip.destination);
  const computedDraftDays = calculateTripDaysInclusive(draftStartDate, draftEndDate);

  const handleAddDraftMember = () => {
    const cleaned = newMemberName.trim();
    if (!cleaned) return;
    const nextColor =
      MEMBER_AVATAR_COLORS[draftMembers.length % MEMBER_AVATAR_COLORS.length];
    setDraftMembers((prev) => [
      ...prev,
      {
        id: `m-custom-${Date.now()}`,
        name: cleaned,
        role: 'friend',
        avatarBg: nextColor,
        mockEmail: `${cleaned.toLowerCase()}.demo@friplan.example`,
      },
    ]);
    setNewMemberName('');
  };

  const handleSaveTripMetaForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (isLocked) return;
    onUpdateTripMeta({
      title: draftTitle.trim() || trip.title,
      destination: draftDestination.trim() || trip.destination,
      startDate: draftStartDate || trip.startDate,
      endDate: draftEndDate || trip.endDate,
      daysCount: computedDraftDays,
      members: draftMembers.length > 0 ? draftMembers : trip.members,
    });
    setEditingTripMeta(false);
  };

  const handleSubmitNotebookPlan = (mode: 'direct' | 'poll') => {
    if (!pendingSearchPlace || isLocked) return;
    const cleanedTitle = planTitle.trim() || pendingSearchPlace.name;
    const cleanedLoc = planLocation.trim() || pendingSearchPlace.area;
    const parsedCost = Math.max(0, Number(planCost) || 0);

    if (mode === 'direct') {
      onSaveDirectItem({
        day: planDay,
        time: planTime || '14:00',
        title: cleanedTitle,
        location: cleanedLoc,
        description:
          planNote.trim() || `从地图搜索加入 Day ${planDay} 行程计划。`,
        costAmount: parsedCost,
        currency: planCurrency,
        mapX: pendingSearchPlace.mapX,
        mapY: pendingSearchPlace.mapY,
        category: planCategory,
        icon: pendingSearchPlace.icon,
        confirmed: planConfirmed,
        completed: false,
      });
      setNotebookDay(planDay);
      onChangeMapDayFilter(planDay);
      onClearPendingSearchPlace?.();
      return;
    }

    onSubmitPollProposal({
      title: cleanedTitle,
      day: planDay,
      time: planTime || '14:00',
      location: cleanedLoc,
      description:
        planNote.trim() || `从地图搜索发起 24 小时旅伴投票。`,
      costAmount: parsedCost,
      currency: planCurrency,
      category: planCategory,
      icon: pendingSearchPlace.icon,
      mapX: pendingSearchPlace.mapX,
      mapY: pendingSearchPlace.mapY,
    });
    setPlannerMode('polls');
    onClearPendingSearchPlace?.();
  };

  const handleDrawerFocusCapture = (e: React.FocusEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      if (typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ block: 'center', behavior: 'smooth' });
        window.setTimeout(() => {
          if (document.activeElement === target) {
            target.scrollIntoView({ block: 'center', behavior: 'smooth' });
          }
        }, 220);
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      data-testid={`desk-drawer-${activeDrawer}`}
      onFocusCapture={handleDrawerFocusCapture}
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center p-2 sm:p-5 animate-desk-backdrop bg-[#49382C]/34"
      onClick={onClose}
    >
      {/* ==================== 1. FULL BOARDING PASS & TRIP HUB ==================== */}
      {activeDrawer === 'boarding' && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`${originAnim} w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#FBF7EE] border-2 border-[#49382C]/25 shadow-[0_26px_64px_rgba(73,56,44,0.34)]`}
        >
          {/* Perforated Vintage Airline Header Strip */}
          <div className="bg-[#49382C] text-[#F5EDDC] px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Plane className="w-4 h-4 text-[#D8C4A4] shrink-0" />
              <span className="font-mono text-xs font-bold tracking-[0.22em] uppercase truncate">
                BOARDING PASS · FRIPLAN AIRLINES
              </span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="收起登机牌返回地图"
              className="min-h-[38px] min-w-[38px] rounded-xl bg-[#F5EDDC]/12 text-[#F5EDDC] hover:bg-[#F5EDDC]/24 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Main Boarding Pass Body + Tear-off Barcode Stub */}
          <div className="grid grid-cols-1 md:grid-cols-[1fr_148px]">
            <div className="p-5 space-y-4">
              {/* Route & Cover Photo */}
              <div className="flex items-start gap-3.5">
                <img
                  src={trip.coverImage}
                  alt={trip.title}
                  referrerPolicy="no-referrer"
                  className="w-20 h-20 rounded-xl object-cover border-2 border-[#D8C4A4] shadow-xs shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[11px] font-mono text-[#7C6552]">
                    <span>FRIPLAN TRIP</span>
                    <span>•</span>
                    <span className="text-[#B85E47] font-bold">
                      {trip.countdownLabel}
                    </span>
                  </div>
                  <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#49382C] mt-0.5 leading-tight">
                    {trip.title}
                  </h2>
                  <p className="text-xs text-[#705C4E] mt-1 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#B85E47] shrink-0" />
                    <span>{trip.destination}</span>
                    <span className="font-mono text-[#8A7462]">
                      ({meta.countryEn} · {meta.airportCode})
                    </span>
                  </p>
                </div>
                {!isLocked && (
                  <button
                    type="button"
                    data-testid="boarding-edit-toggle"
                    onClick={() => setEditingTripMeta((v) => !v)}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-bold inline-flex items-center gap-1 shrink-0 cursor-pointer border transition-colors ${
                      editingTripMeta
                        ? 'bg-[#49382C] text-[#FBF7EE] border-[#49382C]'
                        : 'bg-[#F5EDDC] text-[#49382C] border-[#D8C4A4] hover:border-[#B85E47] hover:text-[#B85E47]'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{editingTripMeta ? '取消编辑' : '编辑旅行资料'}</span>
                  </button>
                )}
              </div>

              {/* Inline Live Trip Info & Destination-Map Sync Editor */}
              {editingTripMeta && !isLocked && (
                <form
                  data-testid="boarding-edit-form"
                  onSubmit={handleSaveTripMetaForm}
                  className="rounded-xl bg-[#F5EDDC]/90 border-2 border-[#B85E47]/35 p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#3E2F25]">
                      动态编辑旅行资料（更换目的地将同步切换国家名与水彩地图）
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label
                        htmlFor="trip-meta-title-input"
                        className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                      >
                        旅行名称
                      </label>
                      <input
                        id="trip-meta-title-input"
                        data-testid="trip-meta-title-input"
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        className="w-full h-9 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-semibold text-[#3E2F25] focus:outline-none focus:border-[#B85E47]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="trip-meta-destination-input"
                        className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                      >
                        目的地（自动联动国家 & 地图）
                      </label>
                      <input
                        id="trip-meta-destination-input"
                        data-testid="trip-meta-destination-input"
                        type="text"
                        value={draftDestination}
                        onChange={(e) => setDraftDestination(e.target.value)}
                        placeholder="如：日本 · 京都"
                        className="w-full h-9 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-semibold text-[#3E2F25] focus:outline-none focus:border-[#B85E47]"
                      />
                    </div>
                  </div>

                  {/* Quick Destination Presets */}
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10.5px] text-[#7D6A5B]">快捷切换：</span>
                      {DESTINATION_PRESETS.map((preset) => (
                        <button
                          key={preset.airportCode}
                          type="button"
                          data-testid={`dest-preset-${preset.airportCode}`}
                          onClick={() => {
                            setDraftDestination(preset.destination);
                            if (
                              draftTitle === trip.title &&
                              !draftTitle.includes(preset.city)
                            ) {
                              setDraftTitle(`${preset.city}旅伴漫游`);
                            }
                          }}
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${
                            draftDestination.includes(preset.city)
                              ? 'bg-[#B85E47] text-[#FBF7EE] border-[#B85E47]'
                              : 'bg-[#FCF8EE] text-[#49382C] border-[#D8C4A4] hover:border-[#B85E47]'
                          }`}
                        >
                          {preset.destination} ({preset.airportCode})
                        </button>
                      ))}
                    </div>
                    <p className="font-mono text-[10.5px] text-[#5C7756] font-semibold">
                      联动预览：{previewDraftMeta.country} · {previewDraftMeta.cityEn} ({previewDraftMeta.airportCode}) · 自动切换对应手绘水彩地图
                    </p>
                  </div>

                  {/* Start & End Date */}
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 items-end">
                    <div>
                      <label
                        htmlFor="trip-meta-start-input"
                        className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                      >
                        出发日期
                      </label>
                      <input
                        id="trip-meta-start-input"
                        data-testid="trip-meta-start-input"
                        type="date"
                        value={draftStartDate}
                        onChange={(e) => setDraftStartDate(e.target.value)}
                        className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-mono text-[#3E2F25]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="trip-meta-end-input"
                        className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                      >
                        返回日期
                      </label>
                      <input
                        id="trip-meta-end-input"
                        data-testid="trip-meta-end-input"
                        type="date"
                        value={draftEndDate}
                        onChange={(e) => setDraftEndDate(e.target.value)}
                        className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-mono text-[#3E2F25]"
                      />
                    </div>
                    <div className="col-span-2 sm:col-span-1 h-9 rounded-lg bg-[#FCF8EE] border border-dashed border-[#D8C4A4] px-2.5 flex items-center justify-between text-xs font-mono font-bold text-[#B85E47]">
                      <span>天数</span>
                      <span>{computedDraftDays} DAYS</span>
                    </div>
                  </div>

                  {/* Companion Roster Editor */}
                  <div className="space-y-1.5">
                    <span className="block text-[10.5px] font-bold text-[#705C4E]">
                      同行人数（{draftMembers.length} 人）
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {draftMembers.map((m) => (
                        <span
                          key={m.id}
                          className="inline-flex items-center gap-1 pl-1.5 pr-2 py-0.5 rounded-full bg-[#FCF8EE] border border-[#D8C4A4] text-[11px] text-[#3E2F25]"
                        >
                          <span
                            className="w-4 h-4 rounded-full text-[9px] font-bold text-[#FBF7EE] flex items-center justify-center"
                            style={{ backgroundColor: m.avatarBg }}
                          >
                            {m.name.slice(0, 1)}
                          </span>
                          <span>{m.name}</span>
                          {m.role !== 'organizer' && draftMembers.length > 1 && (
                            <button
                              type="button"
                              aria-label={`移除旅伴 ${m.name}`}
                              onClick={() =>
                                setDraftMembers((prev) =>
                                  prev.filter((x) => x.id !== m.id)
                                )
                              }
                              className="text-[#8A7462] hover:text-[#B85E47] cursor-pointer"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        data-testid="trip-meta-add-member-input"
                        value={newMemberName}
                        onChange={(e) => setNewMemberName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddDraftMember();
                          }
                        }}
                        placeholder="输入新旅伴昵称..."
                        className="flex-1 h-8 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs text-[#3E2F25]"
                      />
                      <button
                        type="button"
                        onClick={handleAddDraftMember}
                        className="h-8 px-2.5 rounded-lg bg-[#49382C] text-[#FBF7EE] text-[11px] font-bold cursor-pointer"
                      >
                        + 添加旅伴
                      </button>
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setEditingTripMeta(false)}
                      className="h-9 px-3 rounded-xl bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-semibold text-[#705C4E] cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      data-testid="boarding-save-meta-btn"
                      className="h-9 px-4 rounded-xl bg-[#B85E47] hover:bg-[#A04E39] text-[#FBF7EE] text-xs font-bold cursor-pointer"
                    >
                      保存并同步地图
                    </button>
                  </div>
                </form>
              )}

              {/* Ticket Metadata Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-xl bg-[#F5EDDC]/85 border border-[#D8C4A4]/75">
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7462]">
                    DEPART 出发
                  </p>
                  <p className="font-mono text-sm font-bold text-[#49382C] tabular-nums mt-0.5">
                    {startParts.monthDay}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7462]">
                    RETURN 返回
                  </p>
                  <p className="font-mono text-sm font-bold text-[#49382C] tabular-nums mt-0.5">
                    {endParts.monthDay}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7462]">
                    DURATION 天数
                  </p>
                  <p className="font-mono text-sm font-bold text-[#B85E47] tabular-nums mt-0.5">
                    {trip.daysCount} DAYS
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-mono uppercase tracking-wider text-[#8A7462]">
                    GROUP 同行
                  </p>
                  <p className="font-mono text-sm font-bold text-[#49382C] tabular-nums mt-0.5">
                    {trip.members.length} 人同行
                  </p>
                </div>
              </div>

              {/* Companions & Demo Role Switch */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#49382C] inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#B85E47]" />
                    同行旅伴（当前视角：{currentMember.name} ·{' '}
                    {role === 'organizer' ? '发起人' : '同行朋友'}）
                  </span>
                  <button
                    type="button"
                    data-testid="boarding-role-switch"
                    onClick={onToggleRole}
                    className="min-h-[32px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-[11px] font-semibold text-[#49382C] hover:border-[#B85E47] hover:text-[#B85E47] cursor-pointer"
                  >
                    切换体验身份
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {trip.members.map((m) => (
                    <span
                      key={m.id}
                      className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full text-xs border ${
                        m.id === currentMember.id
                          ? 'bg-[#FAECE7] border-[#B85E47]/50 text-[#49382C] font-bold'
                          : 'bg-[#F5EDDC]/65 border-[#D8C4A4]/80 text-[#705C4E]'
                      }`}
                    >
                      <span
                        className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-[#FBF7EE]"
                        style={{ backgroundColor: m.avatarBg }}
                      >
                        {m.name.slice(0, 1)}
                      </span>
                      <span>{m.name}</span>
                      <span className="text-[10px] opacity-75">
                        {m.role === 'organizer' ? '发起人' : '旅伴'}
                      </span>
                    </span>
                  ))}
                </div>
              </div>

              {/* Trip Management Actions (Also serves as Mobile Zero-Navbar Hub!) */}
              <div className="pt-2 border-t border-dashed border-[#49382C]/18 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="boarding-back-trips"
                  onClick={() => {
                    onClose();
                    onBackToTrips();
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-bold text-[#49382C] hover:border-[#B85E47] hover:text-[#B85E47] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>返回行程列表</span>
                </button>

                <button
                  type="button"
                  data-testid="boarding-copy-invite"
                  onClick={onCopyInviteLink}
                  className="min-h-[42px] px-3 rounded-xl bg-[#B85E47] text-[#FBF7EE] hover:bg-[#A04E39] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>邀请好友 ({trip.inviteCode})</span>
                </button>

                <button
                  type="button"
                  data-testid="boarding-pure-share-preview"
                  onClick={() => {
                    onClose();
                    onOpenPureSharePreview();
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-[#FBF7EE] border border-[#49382C]/20 text-xs font-semibold text-[#49382C] hover:bg-[#F5EDDC] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5 text-[#5C7756]" />
                  <span>纯行程只读预览</span>
                </button>

                <button
                  type="button"
                  data-testid="boarding-copy-pure-share"
                  onClick={onCopyPureShareLink}
                  className="min-h-[42px] px-3 rounded-xl bg-[#FBF7EE] border border-[#49382C]/20 text-xs font-semibold text-[#49382C] hover:bg-[#F5EDDC] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5 text-[#B85E47]" />
                  <span>复制纯行程链接</span>
                </button>

                <button
                  type="button"
                  data-testid="boarding-open-album"
                  onClick={() => {
                    onClose();
                    onOpenAlbumNotice();
                  }}
                  className="min-h-[42px] px-3 rounded-xl bg-[#FBF7EE] border border-[#49382C]/20 text-xs font-semibold text-[#49382C] hover:bg-[#F5EDDC] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-[#4C6D73]" />
                  <span>外链团队云相册</span>
                </button>

                {role === 'organizer' && !isLocked ? (
                  <button
                    type="button"
                    data-testid="boarding-lock-trip"
                    onClick={() => {
                      onClose();
                      onRequestLockTrip();
                    }}
                    className="min-h-[42px] px-3 rounded-xl bg-[#FAECE7] border border-[#B85E47]/40 text-xs font-bold text-[#8E3F2C] hover:bg-[#F5DDD5] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>锁定归档行程</span>
                  </button>
                ) : (
                  <div className="min-h-[42px] px-3 rounded-xl bg-[#F5EDDC]/70 border border-dashed border-[#D8C4A4] text-[11px] font-semibold text-[#7C6552] inline-flex items-center justify-center gap-1.5">
                    <Lock className="w-3.5 h-3.5" />
                    <span>{isLocked ? '行程已锁定归档' : '仅发起人可锁定'}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Right Perforated Barcode Tear-Off Stub */}
            <div className="border-t md:border-t-0 md:border-l border-dashed border-[#49382C]/25 bg-[#F5EDDC]/90 px-4 py-4 flex flex-row md:flex-col items-center justify-between gap-3">
              <div className="text-left md:text-center">
                <span className="block font-mono text-[10px] tracking-[0.2em] text-[#8A7462] uppercase">
                  STUB CODE
                </span>
                <span className="font-mono text-sm font-bold text-[#49382C]">
                  {meta.countryCode}-{startParts.codeDigits}
                </span>
              </div>

              <svg
                viewBox="0 0 180 38"
                aria-hidden="true"
                className="w-32 md:w-28 h-8 md:h-28 md:rotate-90"
              >
                {barcodeBars.map((bar, idx) => (
                  <rect
                    key={idx}
                    x={bar.x}
                    y="2"
                    width={bar.width}
                    height="34"
                    fill="#49382C"
                    rx="0.4"
                  />
                ))}
              </svg>

              <span className="font-mono text-[10px] font-bold tracking-widest text-[#B85E47]">
                {trip.inviteCode}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 2. FULL SERRATED BUDGET RECEIPT ==================== */}
      {activeDrawer === 'receipt' && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`${originAnim} w-full max-w-md max-h-[90dvh] flex flex-col relative`}
        >
          <div aria-hidden="true" className="receipt-jagged-top" />
          <div className="relative bg-[#FBF8F1] border-x border-[#49382C]/20 shadow-[0_26px_64px_rgba(73,56,44,0.34)] flex flex-col max-h-[84dvh] overflow-hidden">
            {/* Receipt Header */}
            <div className="px-5 pt-4 pb-3 border-b border-dashed border-[#49382C]/22 flex items-start justify-between gap-2">
              <div>
                <p className="font-mono text-[10px] font-bold tracking-[0.22em] text-[#8A7462] uppercase">
                  RECEIPT · TRAVEL LEDGER
                </p>
                <h2 className="font-serif text-lg font-bold text-[#49382C] mt-0.5">
                  旅行预算收据 · {trip.title}
                </h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="收起预算收据"
                className="min-h-[38px] min-w-[38px] rounded-xl text-[#705C4E] hover:bg-[#F5EDDC] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Day Filter + Currency Toggle */}
            <div className="px-5 py-2.5 bg-[#F5EDDC]/70 border-b border-dashed border-[#49382C]/16 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setReceiptDayFilter('all')}
                  className={`min-h-[30px] px-2.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                    receiptDayFilter === 'all'
                      ? 'bg-[#49382C] text-[#FBF7EE]'
                      : 'bg-[#FBF7EE] text-[#705C4E] border border-[#D8C4A4]'
                  }`}
                >
                  全部天数
                </button>
                {availableDays.map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setReceiptDayFilter(d)}
                    className={`min-h-[30px] px-2.5 rounded-full font-mono text-[11px] font-semibold cursor-pointer ${
                      receiptDayFilter === d
                        ? 'bg-[#B85E47] text-[#FBF7EE]'
                        : 'bg-[#FBF7EE] text-[#705C4E] border border-[#D8C4A4]'
                    }`}
                  >
                    D{d}
                  </button>
                ))}
              </div>

              {receiptSummary.availableCurrencies.length > 1 && (
                <div className="inline-flex rounded-lg border border-[#D8C4A4] bg-[#FBF7EE] p-0.5">
                  {receiptSummary.availableCurrencies.map((c) => (
                    <button
                      key={c.currency}
                      type="button"
                      onClick={() => setReceiptCurrency(c.currency)}
                      className={`px-2 py-0.5 rounded-md font-mono text-[11px] font-bold cursor-pointer ${
                        receiptSummary.currency === c.currency
                          ? 'bg-[#49382C] text-[#FBF7EE]'
                          : 'text-[#7C6552]'
                      }`}
                    >
                      {c.currency}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Scrollable Receipt Body */}
            <div className="px-5 py-3.5 overflow-y-auto space-y-4">
              {/* Category Breakdown */}
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] tracking-[0.16em] text-[#8A7462] uppercase">
                  按分类汇总（{receiptSummary.currency} 币种账单）
                </p>
                {receiptSummary.categories.map((row) => (
                  <div
                    key={row.category}
                    className="flex items-center justify-between text-xs text-[#49382C] py-0.5"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span className="font-semibold">{row.label}</span>
                      <span className="font-mono text-[10px] text-[#8A7462]">
                        ×{row.itemCount}
                      </span>
                    </span>
                    <span className="flex-1 mx-2 border-b border-dotted border-[#49382C]/22" />
                    <span className="font-mono font-bold tabular-nums">
                      {formatCurrencyAmount(receiptSummary.currency, row.amount)}
                    </span>
                  </div>
                ))}
              </div>

              {/* Total & Per-Person Summary Box */}
              <div className="rounded-xl bg-[#F5EDDC] border border-[#D8C4A4] p-3.5 space-y-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-bold text-[#49382C]">
                    总计预算 TOTAL
                  </span>
                  <span className="font-mono text-lg font-bold text-[#B85E47] tabular-nums">
                    {formatCurrencyAmount(
                      receiptSummary.currency,
                      receiptSummary.total
                    )}
                  </span>
                </div>
                <div className="flex items-baseline justify-between gap-2 text-xs text-[#705C4E]">
                  <span>人均预算（{trip.members.length} 人平摊）</span>
                  <span className="font-mono font-bold text-[#49382C] tabular-nums">
                    {formatCurrencyAmount(
                      receiptSummary.currency,
                      receiptSummary.perPerson
                    )}{' '}
                    / 人
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#E5D7C0] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#A9B99A] via-[#D8C4A4] to-[#B85E47]"
                    style={{
                      width: `${Math.min(100, Math.max(18, receiptSummary.usagePercent))}%`,
                    }}
                  />
                </div>
              </div>

              {/* Itemized Expense Details */}
              <div className="space-y-1.5">
                <p className="font-mono text-[10px] tracking-[0.16em] text-[#8A7462] uppercase">
                  逐项明细 ({receiptFilteredItems.length} 笔)
                </p>
                <div className="divide-y divide-dashed divide-[#49382C]/14">
                  {receiptFilteredItems.map((it) => (
                    <button
                      key={it.id}
                      type="button"
                      onClick={() => {
                        onFocusMapItem(it.id, it.day);
                        onClose();
                      }}
                      className="w-full py-2 text-left flex items-center justify-between gap-2 hover:bg-[#F5EDDC]/60 px-1 rounded-lg cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#49382C] truncate">
                          <span className="font-mono text-[10px] text-[#B85E47] mr-1">
                            D{it.day}
                          </span>
                          {it.title}
                        </p>
                        <p className="text-[10px] text-[#8A7462] truncate">
                          {it.category} · {it.location}
                        </p>
                      </div>
                      <span className="font-mono text-xs font-bold text-[#49382C] tabular-nums shrink-0">
                        {formatCurrencyAmount(it.currency, it.costAmount)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Footer Action */}
            <div className="px-5 py-3 border-t border-dashed border-[#49382C]/18 flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] text-[#8A7462]">
                点击明细可定位地图贴纸
              </span>
              {!isLocked && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAddItem();
                  }}
                  className="min-h-[38px] px-3.5 rounded-xl bg-[#B85E47] text-[#FBF7EE] hover:bg-[#A04E39] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>记一笔开销</span>
                </button>
              )}
            </div>
          </div>
          <div aria-hidden="true" className="receipt-jagged-bottom" />
        </div>
      )}

      {/* ==================== 3. MULTI-STICKY-NOTE MEMO SPREAD ==================== */}
      {activeDrawer === 'memo' && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`${originAnim} w-full max-w-4xl max-h-[90dvh] overflow-y-auto rounded-2xl bg-[#F5EDDC]/96 border-2 border-[#D8C4A4] shadow-[0_26px_64px_rgba(73,56,44,0.34)] p-4 sm:p-5 space-y-4`}
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-dashed border-[#49382C]/18 pb-3">
            <div>
              <p className="font-mono text-[10px] font-bold tracking-[0.2em] text-[#8A7462] uppercase">
                MEMO STICKY NOTES · 行前协作便利贴墙
              </p>
              <h2 className="font-serif text-lg sm:text-xl font-bold text-[#49382C]">
                多张便签协作 · 负责人与提醒时间
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="收起便利贴墙"
              className="min-h-[38px] min-w-[38px] rounded-xl bg-[#FBF7EE] border border-[#D8C4A4] text-[#49382C] hover:border-[#B85E47] flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3-Note Tactile Scrapbook Spread */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-start">
            {/* Sticky Note 1: Butter-Yellow Public Pending */}
            <section
              data-testid="memo-sticky-public-pending"
              className="memo-sticky-paper rounded-sm p-4 relative"
            >
              <div
                aria-hidden="true"
                className="washi-tape-strip w-16 h-4 rounded-xs absolute -top-2 left-1/2 -translate-x-1/2 -rotate-2"
              />
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-dashed border-[#49382C]/16">
                <h3 className="font-serif text-sm font-bold text-[#49382C] inline-flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#B85E47]" />
                  <span>行前待办 ({publicPendingMemos.length})</span>
                </h3>
                <span className="font-mono text-[10px] text-[#8A7462]">PUBLIC</span>
              </div>
              <div className="space-y-2.5">
                {publicPendingMemos.length === 0 ? (
                  <p className="text-xs text-[#7C6552] py-3 text-center">
                    所有公开行前事项都已搞定！
                  </p>
                ) : (
                  publicPendingMemos.map((memo) => {
                    const assignee = resolveMember(memo.assigneeId);
                    const tickedByMe = isMemoTickedByMember(memo, currentMember.id);
                    const doneMembers = getPublicMemoDoneMembers(memo, trip.members);
                    return (
                      <div
                        key={memo.id}
                        data-testid={`memo-drawer-row-${memo.id}`}
                        className="flex items-start gap-2 rounded-lg p-1.5 hover:bg-[#49382C]/5"
                      >
                        <button
                          type="button"
                          data-testid={`memo-drawer-toggle-${memo.id}`}
                          disabled={isLocked}
                          onClick={() => onToggleMemo(memo.id)}
                          aria-pressed={tickedByMe}
                          aria-label={`${tickedByMe ? '取消我的勾选' : '勾选我的完成'}：${memo.text}`}
                          className={`mt-0.5 w-4 h-4 rounded-[4px] border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                            tickedByMe
                              ? 'bg-[#5C7756] border-[#5C7756] text-[#FBF7EE]'
                              : 'border-[#49382C]/50 bg-[#FBF7EE] hover:border-[#5C7756]'
                          }`}
                        >
                          {tickedByMe && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#49382C] leading-snug">
                            {memo.text}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="inline-flex items-center gap-1">
                              {doneMembers.length > 0 && (
                                <span className="inline-flex items-center -space-x-1">
                                  {doneMembers.map((m) => (
                                    <span
                                      key={m.id}
                                      title={`${m.name} 已完成`}
                                      className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[8.5px] font-bold text-[#FBF7EE] border border-[#FBF5D6]"
                                      style={{ backgroundColor: m.avatarBg }}
                                    >
                                      {m.name.slice(0, 1)}
                                    </span>
                                  ))}
                                </span>
                              )}
                              <span
                                data-testid={`memo-drawer-progress-${memo.id}`}
                                className="font-mono text-[10px] font-bold text-[#5C7756] tabular-nums"
                              >
                                {formatPublicMemoProgress(
                                  doneMembers.length,
                                  trip.members.length
                                )}
                              </span>
                            </span>
                            {assignee && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#5F4B3E]">
                                <span
                                  className="w-3.5 h-3.5 rounded-full inline-flex items-center justify-center text-[8px] font-bold text-[#FBF7EE]"
                                  style={{ backgroundColor: assignee.avatarBg }}
                                >
                                  {assignee.name.slice(0, 1)}
                                </span>
                                <span>负责：{assignee.name}</span>
                              </span>
                            )}
                            {memo.reminderTime && (
                              <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#B85E47] bg-[#FBF7EE]/85 px-1.5 py-0.5 rounded">
                                <Bell className="w-2.5 h-2.5" />
                                <span>{memo.reminderTime}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Sticky Note 2: Sage-Green Completed Todos (Only when ALL members ticked) */}
            <section
              data-testid="memo-sticky-public-done"
              className="memo-sticky-sage rounded-sm p-4 relative"
            >
              <div
                aria-hidden="true"
                className="washi-tape-strip w-16 h-4 rounded-xs absolute -top-2 left-1/2 -translate-x-1/2 rotate-1"
              />
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-dashed border-[#5C7756]/25">
                <h3 className="font-serif text-sm font-bold text-[#3A4D36] inline-flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-[#5C7756]" />
                  <span>已完成确认 ({publicDoneMemos.length})</span>
                </h3>
                <span className="font-mono text-[10px] text-[#5C7756]">DONE</span>
              </div>
              <div className="space-y-2.5">
                {publicDoneMemos.length === 0 ? (
                  <p className="text-xs text-[#5C7756] py-3 text-center">
                    全员勾选完成后会自动移至此便签
                  </p>
                ) : (
                  publicDoneMemos.map((memo) => {
                    const assignee = resolveMember(memo.assigneeId);
                    const tickedByMe = isMemoTickedByMember(memo, currentMember.id);
                    const doneMembers = getPublicMemoDoneMembers(memo, trip.members);
                    return (
                      <div
                        key={memo.id}
                        data-testid={`memo-drawer-row-${memo.id}`}
                        className="flex items-start gap-2 rounded-lg p-1.5 hover:bg-[#5C7756]/8"
                      >
                        <button
                          type="button"
                          data-testid={`memo-drawer-toggle-${memo.id}`}
                          disabled={isLocked}
                          onClick={() => onToggleMemo(memo.id)}
                          aria-pressed={tickedByMe}
                          aria-label={`取消我的完成勾选：${memo.text}`}
                          className="mt-0.5 w-4 h-4 rounded-[4px] bg-[#5C7756] border border-[#5C7756] text-[#FBF7EE] flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-50"
                        >
                          {tickedByMe && <Check className="w-3 h-3 stroke-[3]" />}
                        </button>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-[#5A6D55] line-through leading-snug">
                            {memo.text}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1">
                            <span className="inline-flex items-center gap-1">
                              <span className="inline-flex items-center -space-x-1">
                                {doneMembers.map((m) => (
                                  <span
                                    key={m.id}
                                    title={`${m.name} 已完成`}
                                    className="w-4 h-4 rounded-full inline-flex items-center justify-center text-[8.5px] font-bold text-[#FBF7EE] border border-[#E7EFE0]"
                                    style={{ backgroundColor: m.avatarBg }}
                                  >
                                    {m.name.slice(0, 1)}
                                  </span>
                                ))}
                              </span>
                              <span
                                data-testid={`memo-drawer-progress-${memo.id}`}
                                className="font-mono text-[10px] font-bold text-[#3A4D36] tabular-nums"
                              >
                                {formatPublicMemoProgress(
                                  doneMembers.length,
                                  trip.members.length
                                )}
                              </span>
                            </span>
                            {assignee && (
                              <span className="text-[10px] text-[#4C6247]">
                                负责：{assignee.name}
                              </span>
                            )}
                            {memo.reminderTime && (
                              <span className="font-mono text-[9.5px] text-[#5C7756]">
                                {memo.reminderTime}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* Sticky Note 3: Watercolor-Blue Private Notes */}
            <section
              data-testid="memo-sticky-private"
              className="memo-sticky-blue rounded-sm p-4 relative"
            >
              <div
                aria-hidden="true"
                className="washi-tape-strip w-16 h-4 rounded-xs absolute -top-2 left-1/2 -translate-x-1/2 -rotate-1"
              />
              <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-dashed border-[#4C6D73]/28">
                <h3 className="font-serif text-sm font-bold text-[#334E53] inline-flex items-center gap-1.5">
                  <EyeOff className="w-3.5 h-3.5 text-[#4C6D73]" />
                  <span>仅自己可见 ({privateMemos.length})</span>
                </h3>
                <span className="font-mono text-[10px] text-[#4C6D73]">
                  PRIVATE
                </span>
              </div>
              <div className="space-y-2.5">
                {privateMemos.length === 0 ? (
                  <p className="text-xs text-[#4C6D73] py-3 text-center">
                    记录证件号、私密预算或惊喜礼物，不会出现在纯行程分享中
                  </p>
                ) : (
                  privateMemos.map((memo) => (
                    <div
                      key={memo.id}
                      className="flex items-start gap-2 rounded-lg p-1.5 hover:bg-[#4C6D73]/8"
                    >
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => onToggleMemo(memo.id)}
                        className={`mt-0.5 w-4 h-4 rounded-[4px] border flex items-center justify-center shrink-0 cursor-pointer ${
                          memo.completed
                            ? 'bg-[#4C6D73] border-[#4C6D73] text-[#FBF7EE]'
                            : 'bg-[#FBF7EE] border-[#4C6D73]/55'
                        }`}
                      >
                        {memo.completed && <Check className="w-3 h-3 stroke-[3]" />}
                      </button>
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-xs leading-snug ${
                            memo.completed
                              ? 'line-through text-[#5A757A]'
                              : 'font-semibold text-[#2E4549]'
                          }`}
                        >
                          {memo.text}
                        </p>
                        {memo.reminderTime && (
                          <span className="inline-flex items-center gap-0.5 font-mono text-[10px] text-[#4C6D73] mt-1">
                            <Bell className="w-2.5 h-2.5" />
                            <span>{memo.reminderTime}</span>
                          </span>
                        )}
                      </div>
                      {!isLocked && (
                        <button
                          type="button"
                          onClick={() => onDeletePrivateMemo(memo.id)}
                          aria-label="删除私密备忘"
                          className="p-1 text-[#5A757A] hover:text-[#B85E47] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>

          {/* Add New Memo Form with Assignee + Reminder Time */}
          {!isLocked && (
            <form
              onSubmit={handleCreateMemo}
              className="rounded-xl bg-[#FBF7EE] border border-[#D8C4A4] p-3.5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] p-0.5">
                  <button
                    type="button"
                    onClick={() => setNewMemoScope('public')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      newMemoScope === 'public'
                        ? 'bg-[#49382C] text-[#FBF7EE]'
                        : 'text-[#705C4E]'
                    }`}
                  >
                    公开待办
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewMemoScope('private')}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer ${
                      newMemoScope === 'private'
                        ? 'bg-[#4C6D73] text-[#FBF7EE]'
                        : 'text-[#705C4E]'
                    }`}
                  >
                    仅自己可见
                  </button>
                </div>

                {newMemoScope === 'public' && (
                  <select
                    aria-label="选择负责人"
                    value={newMemoAssigneeId}
                    onChange={(e) => setNewMemoAssigneeId(e.target.value)}
                    className="min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-semibold text-[#49382C]"
                  >
                    {trip.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        负责人：{m.name}
                      </option>
                    ))}
                  </select>
                )}

                <input
                  type="text"
                  value={newMemoReminder}
                  onChange={(e) => setNewMemoReminder(e.target.value)}
                  placeholder="提醒时间（如 04.10 18:00）"
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-mono text-[#49382C] placeholder:text-[#96816F] w-44"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  data-testid="memo-drawer-input"
                  value={newMemoText}
                  onChange={(e) => setNewMemoText(e.target.value)}
                  placeholder={
                    newMemoScope === 'public'
                      ? '写下新的团队行前待办事项...'
                      : '写下仅自己可见的私密备忘...'
                  }
                  className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#F5EDDC]/70 border border-[#D8C4A4] text-xs sm:text-sm text-[#49382C] placeholder:text-[#96816F] focus:outline-none focus:border-[#B85E47]"
                />
                <button
                  type="submit"
                  className="min-h-[40px] px-4 rounded-xl bg-[#B85E47] text-[#FBF7EE] hover:bg-[#A04E39] text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>贴上便签</span>
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* ==================== 4. FLIPPABLE LEATHER SPIRAL NOTEBOOK (PLANNER + POLLS) ==================== */}
      {activeDrawer === 'planner' && (
        <div
          onClick={(e) => e.stopPropagation()}
          className={`${originAnim} w-full max-w-3xl max-h-[90dvh] leather-planner-cover p-1.5 sm:p-2 rounded-2xl shadow-[0_26px_64px_rgba(73,56,44,0.38)] flex flex-col`}
        >
          <div className="w-full flex-1 min-h-0 flex flex-col rounded-xl bg-[#FBF7EE] border border-[#49382C]/24 overflow-hidden">
          {/* Spiral Metal Rings Top Binding */}
          <div className="bg-[#EFE3CC] border-b border-[#D8C4A4] px-5 pt-2.5 pb-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 overflow-hidden" aria-hidden="true">
              {Array.from({ length: 12 }).map((_, i) => (
                <span
                  key={i}
                  className="w-3.5 h-3.5 rounded-full border-[2px] border-[#6A584C] bg-[#F5EDDC] shadow-inner shrink-0"
                />
              ))}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="收起螺旋笔记本"
              className="min-h-[36px] min-w-[36px] rounded-xl bg-[#FBF7EE] border border-[#D8C4A4] text-[#49382C] hover:border-[#B85E47] flex items-center justify-center cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Notebook Header & Mode Switch (每日行程与手记 / 讨论与24h投票) */}
          <div className="px-5 py-3 bg-[#FBF7EE] border-b border-dashed border-[#49382C]/18 flex flex-wrap items-center justify-between gap-2.5">
            <div className="inline-flex rounded-xl bg-[#F5EDDC] border border-[#D8C4A4] p-0.5">
              <button
                type="button"
                data-testid="planner-tab-schedule"
                onClick={() => setPlannerMode('schedule')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  plannerMode === 'schedule'
                    ? 'bg-[#49382C] text-[#FBF7EE]'
                    : 'text-[#705C4E]'
                }`}
              >
                <NotebookPen className="w-3.5 h-3.5" />
                <span>每日行程与自由手记</span>
              </button>
              <button
                type="button"
                data-testid="planner-tab-polls"
                onClick={() => setPlannerMode('polls')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                  plannerMode === 'polls'
                    ? 'bg-[#B85E47] text-[#FBF7EE]'
                    : 'text-[#705C4E]'
                }`}
              >
                <Vote className="w-3.5 h-3.5" />
                <span>讨论与24h投票</span>
                {activePolls.length > 0 && (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded-full bg-[#FBF7EE]/20">
                    {activePolls.length}
                  </span>
                )}
              </button>
            </div>

            {plannerMode === 'schedule' ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="notebook-prev-day"
                  disabled={notebookDay <= 1}
                  onClick={() => handleFlipDay(notebookDay - 1)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-bold text-[#49382C] disabled:opacity-40 inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>上一页</span>
                </button>
                <span className="font-mono text-xs font-bold text-[#B85E47] px-2 tabular-nums">
                  Day {notebookDay} / {availableDays.length}
                </span>
                <button
                  type="button"
                  data-testid="notebook-next-day"
                  disabled={notebookDay >= availableDays.length}
                  onClick={() => handleFlipDay(notebookDay + 1)}
                  className="min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs font-bold text-[#49382C] disabled:opacity-40 inline-flex items-center gap-0.5 cursor-pointer"
                >
                  <span>下一页</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              !isLocked && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenNewPoll();
                  }}
                  className="min-h-[36px] px-3.5 rounded-xl bg-[#B85E47] text-[#FBF7EE] hover:bg-[#A04E39] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>发起24h新提议</span>
                </button>
              )
            )}
          </div>

          {/* Notebook Page Content */}
          <div className="flex-1 overflow-y-auto p-5 bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,rgba(73,56,44,0.06)_31px,rgba(73,56,44,0.06)_32px)]">
            {plannerMode === 'schedule' ? (
              <div className="space-y-4">
                {/* Map-Search Linked Plan Setup Panel */}
                {pendingSearchPlace && !isLocked && (
                  <div
                    data-testid="notebook-plan-setup-card"
                    className="rounded-xl bg-[#FAF1DE] border-2 border-[#B85E47]/45 p-4 space-y-3 shadow-sm"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="font-mono text-[10px] font-bold tracking-[0.16em] text-[#B85E47] uppercase">
                          MAP SEARCH → NOTEBOOK PLANNER
                        </p>
                        <h3 className="font-serif text-base font-bold text-[#3E2F25]">
                          新地点计划设置 · 直接写入日程或发起投票
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => onClearPendingSearchPlace?.()}
                        aria-label="关闭新地点计划设置"
                        className="w-7 h-7 rounded-lg hover:bg-[#ECE0C7] text-[#705C4E] flex items-center justify-center cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="nb-plan-title"
                          className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                        >
                          地点 / 活动名称
                        </label>
                        <input
                          id="nb-plan-title"
                          data-testid="nb-plan-title-input"
                          type="text"
                          value={planTitle}
                          onChange={(e) => setPlanTitle(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-semibold text-[#3E2F25]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="nb-plan-location"
                          className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                        >
                          区域 / 地址
                        </label>
                        <input
                          id="nb-plan-location"
                          type="text"
                          value={planLocation}
                          onChange={(e) => setPlanLocation(e.target.value)}
                          className="w-full h-9 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs text-[#3E2F25]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <div>
                        <label
                          htmlFor="nb-plan-day"
                          className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                        >
                          安排到第几天
                        </label>
                        <select
                          id="nb-plan-day"
                          data-testid="nb-plan-day-select"
                          value={planDay}
                          onChange={(e) => setPlanDay(Number(e.target.value))}
                          className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-mono font-bold text-[#3E2F25]"
                        >
                          {availableDays.map((d) => (
                            <option key={d} value={d}>
                              Day {d}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="nb-plan-time"
                          className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                        >
                          时间
                        </label>
                        <input
                          id="nb-plan-time"
                          type="time"
                          value={planTime}
                          onChange={(e) => setPlanTime(e.target.value)}
                          className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-mono text-[#3E2F25]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="nb-plan-category"
                          className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                        >
                          地点分类
                        </label>
                        <select
                          id="nb-plan-category"
                          value={planCategory}
                          onChange={(e) =>
                            setPlanCategory(e.target.value as ItineraryCategory)
                          }
                          className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-semibold text-[#3E2F25]"
                        >
                          {PLAN_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="nb-plan-cost"
                          className="block text-[10.5px] font-bold text-[#705C4E] mb-1"
                        >
                          预估预算
                        </label>
                        <div className="flex items-center gap-1">
                          <input
                            id="nb-plan-cost"
                            data-testid="nb-plan-cost-input"
                            type="number"
                            min={0}
                            value={planCost}
                            onChange={(e) => setPlanCost(e.target.value)}
                            className="w-full h-9 px-2 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs font-mono text-[#3E2F25]"
                          />
                          <select
                            aria-label="选择币种"
                            value={planCurrency}
                            onChange={(e) => setPlanCurrency(e.target.value)}
                            className="h-9 px-1.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-[11px] font-mono font-bold text-[#3E2F25]"
                          >
                            {PLAN_CURRENCIES.map((cur) => (
                              <option key={cur} value={cur}>
                                {cur}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#49382C] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={planConfirmed}
                          onChange={(e) => setPlanConfirmed(e.target.checked)}
                          className="accent-[#5C7756]"
                        />
                        <span>已确认地点（取消勾选则在地图显示半透明待定贴纸）</span>
                      </label>
                    </div>

                    <input
                      type="text"
                      value={planNote}
                      onChange={(e) => setPlanNote(e.target.value)}
                      placeholder="备注或贴入小红书 / Instagram 攻略链接..."
                      className="w-full h-9 px-2.5 rounded-lg bg-[#FCF8EE] border border-[#D8C4A4] text-xs text-[#3E2F25]"
                    />

                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        data-testid="notebook-plan-submit-poll"
                        onClick={() => handleSubmitNotebookPlan('poll')}
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#FCF8EE] border border-[#49382C]/25 text-xs font-bold text-[#49382C] hover:border-[#B85E47] hover:text-[#B85E47] cursor-pointer"
                      >
                        发起 24h 投票
                      </button>
                      <button
                        type="button"
                        data-testid="notebook-plan-save-direct"
                        onClick={() => handleSubmitNotebookPlan('direct')}
                        className="min-h-[38px] px-4 rounded-xl bg-[#B85E47] hover:bg-[#A04E39] text-[#FBF7EE] text-xs font-bold cursor-pointer"
                      >
                        加入日程并落点地图
                      </button>
                    </div>
                  </div>
                )}

                {/* Day Page Header + Quick Day Tabs */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-[#B85E47]" />
                    <h3 className="font-serif text-lg font-bold text-[#49382C]">
                      Day {notebookDay} ·{' '}
                      {formatDayShortDate(trip.startDate, notebookDay)} 行程规划
                    </h3>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {availableDays.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => handleFlipDay(d)}
                        className={`px-2.5 py-1 rounded-md font-mono text-[11px] font-bold cursor-pointer shrink-0 ${
                          notebookDay === d
                            ? 'bg-[#B85E47] text-[#FBF7EE]'
                            : 'bg-[#F5EDDC] text-[#705C4E] border border-[#D8C4A4]'
                        }`}
                      >
                        D{d}
                      </button>
                    ))}
                    {!isLocked && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenAddItem();
                        }}
                        className="min-h-[30px] px-2.5 rounded-lg bg-[#49382C] text-[#FBF7EE] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Plus className="w-3 h-3 shrink-0" />
                        <span>加景点</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Day Items List with "Set as Day's Map Primary Anchor" Toggle */}
                <div className="space-y-2.5">
                  {dayScheduleItems.length === 0 ? (
                    <div className="rounded-xl bg-[#F5EDDC]/80 border border-dashed border-[#D8C4A4] p-5 text-center text-xs text-[#7C6552]">
                      Day {notebookDay} 还没有安排具体站点，点击右上角「加景点」即可落点到地图。
                    </div>
                  ) : (
                    dayScheduleItems.map((item) => {
                      const iconOpt = resolveItineraryIcon(
                        item.category,
                        item.icon
                      );
                      const IconComp = iconOpt.Icon;
                      const isPrimary = item.id === primaryDayItemId;
                      return (
                        <div
                          key={item.id}
                          className={`rounded-xl border p-3 bg-[#FBF7EE]/95 transition-colors ${
                            item.completed
                              ? 'border-[#A9B99A] bg-[#F2F6EE]/90'
                              : item.confirmed === false
                                ? 'border-dashed border-[#B85E47]/45 bg-[#FBF7EE]/80'
                                : 'border-[#D8C4A4]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <button
                              type="button"
                              disabled={isLocked}
                              onClick={() => onToggleItemCompleted(item.id)}
                              aria-label={
                                item.completed ? '取消打卡' : '盖绿色打卡印章'
                              }
                              className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                                item.completed
                                  ? 'bg-[#5C7756] border-[#5C7756] text-[#FBF7EE]'
                                  : 'bg-[#FBF7EE] border-[#49382C]/35 hover:border-[#5C7756]'
                              }`}
                            >
                              {item.completed && (
                                <Check className="w-3.5 h-3.5 stroke-[3]" />
                              )}
                            </button>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono text-xs font-bold text-[#B85E47] tabular-nums">
                                  {item.time}
                                </span>
                                <span
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold border ${iconOpt.colorClass}`}
                                >
                                  <IconComp className="w-2.5 h-2.5" />
                                  <span>{item.category}</span>
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    onFocusMapItem(item.id, item.day);
                                    onClose();
                                  }}
                                  className={`text-sm font-bold text-left hover:text-[#B85E47] cursor-pointer ${
                                    item.completed
                                      ? 'line-through text-[#5A6D55]'
                                      : 'text-[#49382C]'
                                  }`}
                                >
                                  {item.title}
                                </button>
                                {item.confirmed === false && (
                                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#FAECE7] text-[#B85E47]">
                                    待确认
                                  </span>
                                )}
                              </div>

                              <p className="text-xs text-[#705C4E] mt-1">
                                {item.location} · 估算{' '}
                                <span className="font-mono font-semibold text-[#49382C]">
                                  {formatCurrencyAmount(
                                    item.currency,
                                    item.costAmount
                                  )}
                                </span>
                              </p>

                              {item.description && (
                                <p className="text-xs text-[#5E4A3D] mt-1 leading-relaxed break-words [overflow-wrap:anywhere]">
                                  {item.description}
                                </p>
                              )}

                              <div className="flex flex-wrap items-center gap-2 mt-2">
                                <button
                                  type="button"
                                  data-testid={`set-day-primary-${item.id}`}
                                  disabled={isLocked}
                                  onClick={() =>
                                    onSetDayPrimaryItem(item.day, item.id)
                                  }
                                  className={`min-h-[28px] px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                                    isPrimary
                                      ? 'bg-[#FAECE7] text-[#B85E47] border border-[#B85E47]/40'
                                      : 'bg-[#F5EDDC] text-[#705C4E] border border-[#D8C4A4] hover:border-[#B85E47] hover:text-[#B85E47]'
                                  }`}
                                >
                                  <Star
                                    className={`w-3 h-3 ${
                                      isPrimary ? 'fill-[#B85E47]' : ''
                                    }`}
                                  />
                                  <span>
                                    {isPrimary
                                      ? '当前为全览地图该日主位置'
                                      : '设为当天地图主位置'}
                                  </span>
                                </button>

                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onClose();
                                      onEditItem(item);
                                    }}
                                    className="min-h-[28px] px-2.5 rounded-lg bg-[#FBF7EE] border border-[#D8C4A4] text-[11px] font-semibold text-[#49382C] hover:border-[#B85E47] inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>编辑</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Freeform Daily Journal Note */}
                <div className="rounded-xl bg-[#FAF3E3] border border-[#D8C4A4] p-3.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="planner-daily-note"
                      className="text-xs font-bold text-[#49382C] inline-flex items-center gap-1.5"
                    >
                      <NotebookPen className="w-3.5 h-3.5 text-[#B85E47]" />
                      <span>Day {notebookDay} 自由文字记录与灵感草稿</span>
                    </label>
                    <span className="font-mono text-[10px] text-[#8A7462]">
                      实时本地保存
                    </span>
                  </div>
                  <textarea
                    id="planner-daily-note"
                    data-testid="planner-daily-note-input"
                    rows={3}
                    disabled={isLocked}
                    value={trip.dailyNotes?.[notebookDay] ?? ''}
                    onChange={(e) =>
                      onUpdateDailyNote(notebookDay, e.target.value)
                    }
                    placeholder={`随手记下 Day ${notebookDay} 的穿搭建议、集合暗号、顺路小店或雨天备选方案...`}
                    className="w-full rounded-lg bg-[#FBF7EE] border border-[#D8C4A4] p-2.5 text-xs sm:text-sm text-[#49382C] placeholder:text-[#96816F] leading-relaxed focus:outline-none focus:border-[#B85E47]"
                  />
                </div>
              </div>
            ) : (
              /* ==================== 24H POLLS & DISCUSSION PAGE ==================== */
              <div className="space-y-4">
                {activePolls.length === 0 ? (
                  <div className="rounded-xl bg-[#F5EDDC]/80 border border-dashed border-[#D8C4A4] p-6 text-center space-y-2">
                    <p className="font-serif text-base font-bold text-[#49382C]">
                      当前没有进行中的 24 小时行程投票
                    </p>
                    <p className="text-xs text-[#7C6552]">
                      任何同行旅伴都可以发起新提议，超过半数赞成（≥{majorityThreshold}
                      票）将自动写入路线图与预算收据。
                    </p>
                  </div>
                ) : (
                  activePolls.map((poll) => {
                    const yesCount = poll.yesVoterIds.length;
                    const noCount = poll.noVoterIds.length;
                    const votedYes = poll.yesVoterIds.includes(currentMember.id);
                    const votedNo = poll.noVoterIds.includes(currentMember.id);
                    const pct = Math.min(
                      100,
                      Math.round((yesCount / majorityThreshold) * 100)
                    );
                    const draft = commentDrafts[poll.id] ?? '';

                    return (
                      <article
                        key={poll.id}
                        data-testid={`poll-card-${poll.id}`}
                        className="rounded-xl bg-[#FBF7EE] border border-[#D8C4A4] p-4 space-y-3 shadow-xs"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5 text-[11px] font-mono text-[#B85E47] font-bold">
                              <span>
                                Day {poll.day} · {poll.time}
                              </span>
                              <span>•</span>
                              <span>{poll.category}</span>
                              <span>•</span>
                              <span>{poll.proposerName} 提议</span>
                            </div>
                            <h3 className="font-serif text-base font-bold text-[#49382C] mt-0.5">
                              {poll.title}
                            </h3>
                            <p className="text-xs text-[#705C4E] mt-0.5">
                              {poll.location} · 估算{' '}
                              {formatCurrencyAmount(
                                poll.currency,
                                poll.costAmount
                              )}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAECE7] text-[#B85E47] font-mono text-[11px] font-bold tabular-nums">
                            <Clock className="w-3 h-3" />
                            <span>
                              剩余 {poll.remainingHours}h {poll.remainingMinutes}m
                            </span>
                          </span>
                        </div>

                        {poll.description && (
                          <p className="text-xs text-[#5E4A3D] leading-relaxed bg-[#F5EDDC]/65 rounded-lg p-2.5 break-words [overflow-wrap:anywhere]">
                            {poll.description}
                          </p>
                        )}

                        {/* Majority Progress */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                            <span className="text-[#5C7756] font-bold">
                              赞成 {yesCount} / 需 {majorityThreshold} 票自动采纳
                            </span>
                            <span className="text-[#8A7462]">反对 {noCount}</span>
                          </div>
                          <div className="h-2 rounded-full bg-[#EFE3CC] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#5C7756] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>

                        {/* Vote Buttons */}
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isLocked}
                            data-testid={`poll-vote-yes-${poll.id}`}
                            onClick={() => onVote(poll.id, 'yes')}
                            className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer border ${
                              votedYes
                                ? 'bg-[#5C7756] border-[#5C7756] text-[#FBF7EE]'
                                : 'bg-[#EDF3E7] border-[#A9B99A] text-[#3A4D36] hover:bg-[#DFEBD5]'
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span>赞成加入 ({yesCount})</span>
                          </button>

                          <button
                            type="button"
                            disabled={isLocked}
                            data-testid={`poll-vote-no-${poll.id}`}
                            onClick={() => onVote(poll.id, 'no')}
                            className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer border ${
                              votedNo
                                ? 'bg-[#B85E47] border-[#B85E47] text-[#FBF7EE]'
                                : 'bg-[#F5EDDC] border-[#D8C4A4] text-[#705C4E] hover:border-[#B85E47]'
                            }`}
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                            <span>暂不考虑 ({noCount})</span>
                          </button>
                        </div>

                        {/* Comments */}
                        <div className="pt-2 border-t border-dashed border-[#49382C]/14 space-y-2">
                          <div className="flex items-center gap-1 text-[11px] font-bold text-[#705C4E]">
                            <MessageCircle className="w-3 h-3" />
                            <span>旅伴讨论 ({poll.comments.length})</span>
                          </div>
                          {poll.comments.map((c) => (
                            <div
                              key={c.id}
                              className="text-xs text-[#49382C] bg-[#F5EDDC]/60 rounded-lg px-2.5 py-1.5"
                            >
                              <span className="font-bold mr-1.5">
                                {c.authorName}
                              </span>
                              <span className="text-[10px] text-[#8A7462] mr-1.5">
                                {c.createdAt}
                              </span>
                              <span>{c.content}</span>
                            </div>
                          ))}
                          {!isLocked && (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (!draft.trim()) return;
                                onAddComment(poll.id, draft.trim());
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [poll.id]: '',
                                }));
                              }}
                              className="flex items-center gap-1.5"
                            >
                              <input
                                type="text"
                                value={draft}
                                onChange={(e) =>
                                  setCommentDrafts((prev) => ({
                                    ...prev,
                                    [poll.id]: e.target.value,
                                  }))
                                }
                                placeholder="补充一句讨论意见..."
                                className="flex-1 min-h-[34px] px-2.5 rounded-lg bg-[#F5EDDC] border border-[#D8C4A4] text-xs text-[#49382C] focus:outline-none focus:border-[#B85E47]"
                              />
                              <button
                                type="submit"
                                aria-label="发送讨论"
                                className="min-h-[34px] px-3 rounded-lg bg-[#49382C] text-[#FBF7EE] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Send className="w-3 h-3" />
                              </button>
                            </form>
                          )}
                        </div>
                      </article>
                    );
                  })
                )}

                {endedPolls.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="font-mono text-[10px] tracking-[0.16em] text-[#8A7462] uppercase">
                      已结束决议 ({endedPolls.length})
                    </p>
                    {endedPolls.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl bg-[#F2F6EE] border border-[#A9B99A] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#3A4D36] truncate">
                            {p.title}
                          </p>
                          <p className="text-[11px] text-[#5C7756]">
                            Day {p.day} · {p.location}
                          </p>
                        </div>
                        <span className="inline-flex items-center gap-1 font-bold text-[#5C7756] shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {p.status === 'adopted' ? '已自动采纳' : '未通过'}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
