import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plane } from 'lucide-react';
import type {
  ItineraryIconKey,
  ItineraryItem,
  Member,
  Trip,
  UserRole,
} from '../types/trip';
import {
  aggregateReceiptByCategory,
  formatCurrencyAmount,
  formatPublicMemoProgress,
  getPublicMemoDoneMembers,
  isMemoTickedByMember,
  isPublicMemoFullyDone,
} from '../utils/tripRules';
import { isMobileKeyboardViewport } from '../utils/placeSearch';
import {
  formatBoardingPassDate,
  getTicketCountryMeta,
} from '../utils/tripTicketMeta';
import { DeskHeader } from './desk/DeskHeader';
import { BoardingPassCard } from './desk/BoardingPassCard';
import { ReceiptBudgetCard } from './desk/ReceiptBudgetCard';
import {
  FoldedParchmentMap,
  type MapSearchSelection,
  type PendingSearchPlace,
} from './desk/FoldedParchmentMap';
import { MemoPadCard } from './desk/MemoPadCard';
import { SpiralPlannerCard } from './desk/SpiralPlannerCard';
import {
  DeskModuleDrawers,
  type DeskDrawerType,
} from './desk/DeskModuleDrawers';

export interface TripMetaUpdatePayload {
  title: string;
  destination: string;
  startDate: string;
  endDate: string;
  daysCount: number;
  members: Member[];
}

export interface PollProposalPayload {
  title: string;
  day: number;
  time: string;
  location: string;
  description: string;
  costAmount: number;
  currency: string;
  category: ItineraryItem['category'];
  icon?: ItineraryIconKey;
  mapX?: number;
  mapY?: number;
}

interface TravelDeskWorkspaceProps {
  trip: Trip;
  role: UserRole;
  currentMember: Member;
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

export function TravelDeskWorkspace({
  trip,
  role,
  currentMember,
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
  onOpenNewPoll,
  onVote,
  onAddComment,
  onToggleMemo,
  onAddMemo,
  onDeletePrivateMemo,
}: TravelDeskWorkspaceProps) {
  // Unified map Day filter synced bidirectionally with Spiral Planner
  const [mapDayFilter, setMapDayFilter] = useState<number | 'all'>('all');
  // Detail popover is always closed by default until the user clicks a stop inside a Day map
  const [selectedDesktopItemId, setSelectedDesktopItemId] = useState<
    string | null
  >(null);
  const [selectedMobileItemId, setSelectedMobileItemId] = useState<
    string | null
  >(null);
  const [activeDrawer, setActiveDrawer] = useState<DeskDrawerType>(null);
  const [plannerInitialMode, setPlannerInitialMode] = useState<
    'schedule' | 'polls'
  >('schedule');
  const [pendingSearchPlace, setPendingSearchPlace] =
    useState<PendingSearchPlace | null>(null);
  const [isMobileInputFocused, setIsMobileInputFocused] = useState(false);
  const [isKeyboardViewportOpen, setIsKeyboardViewportOpen] = useState(false);

  useEffect(() => {
    setMapDayFilter('all');
    setSelectedDesktopItemId(null);
    setSelectedMobileItemId(null);
    setActiveDrawer(null);
    setPendingSearchPlace(null);
  }, [trip.id]);

  // Mobile keyboard & input-focus guard: hide bottom deck whenever any text input/textarea is focused
  // or visualViewport shrinks below 75% of window.innerHeight.
  useEffect(() => {
    const NON_TEXT_INPUT_TYPES = new Set([
      'checkbox',
      'radio',
      'button',
      'submit',
      'reset',
      'range',
      'color',
      'file',
      'hidden',
    ]);

    const isTextEntryElement = (target: EventTarget | null): boolean => {
      if (!(target instanceof HTMLElement)) return false;
      if (target.tagName === 'TEXTAREA') return true;
      if (target.tagName === 'INPUT') {
        const type = ((target as HTMLInputElement).type || 'text').toLowerCase();
        return !NON_TEXT_INPUT_TYPES.has(type);
      }
      return target.isContentEditable;
    };

    const syncFocusState = () => {
      setIsMobileInputFocused(isTextEntryElement(document.activeElement));
    };

    const handleFocusIn = (e: FocusEvent) => {
      if (isTextEntryElement(e.target)) {
        setIsMobileInputFocused(true);
      }
    };

    const handleFocusOut = (e: FocusEvent) => {
      if (isTextEntryElement(e.relatedTarget)) {
        setIsMobileInputFocused(true);
        return;
      }
      window.requestAnimationFrame(syncFocusState);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTextEntryElement(document.activeElement)) {
        (document.activeElement as HTMLElement).blur();
        setIsMobileInputFocused(false);
      }
    };

    const handlePopState = () => {
      if (isTextEntryElement(document.activeElement)) {
        (document.activeElement as HTMLElement).blur();
      }
      setIsMobileInputFocused(false);
    };

    const checkVisualViewport = () => {
      const vv = window.visualViewport;
      if (!vv) {
        setIsKeyboardViewportOpen(false);
        return;
      }
      setIsKeyboardViewportOpen(
        isMobileKeyboardViewport(vv.height, window.innerHeight)
      );
    };

    checkVisualViewport();
    document.addEventListener('focusin', handleFocusIn);
    document.addEventListener('focusout', handleFocusOut);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('resize', checkVisualViewport);
    window.visualViewport?.addEventListener('resize', checkVisualViewport);
    window.visualViewport?.addEventListener('scroll', checkVisualViewport);

    return () => {
      document.removeEventListener('focusin', handleFocusIn);
      document.removeEventListener('focusout', handleFocusOut);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('resize', checkVisualViewport);
      window.visualViewport?.removeEventListener('resize', checkVisualViewport);
      window.visualViewport?.removeEventListener('scroll', checkVisualViewport);
    };
  }, []);

  const hideMobileDeck = isMobileInputFocused || isKeyboardViewportOpen;

  const handleChangeMapDayFilter = (nextDay: number | 'all') => {
    setMapDayFilter(nextDay);
    setSelectedDesktopItemId(null);
    setSelectedMobileItemId(null);
  };

  const openPlanner = (mode: 'schedule' | 'polls' = 'schedule') => {
    setPlannerInitialMode(mode);
    setActiveDrawer('planner');
  };

  const handleCloseDrawer = () => {
    setActiveDrawer(null);
    setPendingSearchPlace(null);
  };

  const handleSelectSearchPlace = (selection: MapSearchSelection) => {
    if (selection.type === 'existing') {
      setPendingSearchPlace(null);
      setMapDayFilter(selection.item.day);
      setSelectedDesktopItemId(selection.item.id);
      setSelectedMobileItemId(selection.item.id);
      setPlannerInitialMode('schedule');
      setActiveDrawer('planner');
      return;
    }
    setPendingSearchPlace(selection.place);
    setPlannerInitialMode('schedule');
    setActiveDrawer('planner');
  };

  const handleFocusItemFromPlannerOrReceipt = (itemId: string, day: number) => {
    setMapDayFilter(day);
    setSelectedDesktopItemId(itemId);
    setSelectedMobileItemId(itemId);
  };

  // Dynamic previews for Mobile Bottom 2-Row Tactile Stack
  const meta = useMemo(
    () => getTicketCountryMeta(trip.destination),
    [trip.destination]
  );
  const depDate = useMemo(
    () => formatBoardingPassDate(trip.startDate),
    [trip.startDate]
  );
  const arrDate = useMemo(
    () => formatBoardingPassDate(trip.endDate),
    [trip.endDate]
  );
  const receiptPreview = useMemo(
    () => aggregateReceiptByCategory(trip.items, trip.members.length),
    [trip.items, trip.members.length]
  );
  const firstMemo = useMemo(() => {
    const publicMemos = trip.memos.filter((m) => m.scope === 'public');
    return (
      publicMemos.find((m) => !isPublicMemoFullyDone(m, trip.members)) ??
      publicMemos[0] ??
      null
    );
  }, [trip.memos, trip.members]);
  const firstMemoDoneMembers = useMemo(
    () => (firstMemo ? getPublicMemoDoneMembers(firstMemo, trip.members) : []),
    [firstMemo, trip.members]
  );
  const firstMemoTickedByMe = firstMemo
    ? isMemoTickedByMember(firstMemo, currentMember.id)
    : false;
  const firstMemoFullyDone = firstMemo
    ? isPublicMemoFullyDone(firstMemo, trip.members)
    : false;
  const activePollCount = trip.polls.filter((p) => p.status === 'active').length;

  return (
    <div className="h-[100dvh] overflow-hidden flex flex-col bg-[#DFD3BA]">
      {/* Unified Responsive Top Bar (Desktop 68px / Mobile 56px) */}
      <DeskHeader
        trip={trip}
        role={role}
        currentMember={currentMember}
        onBackToTrips={onBackToTrips}
        onToggleRole={onToggleRole}
      />

      {/* ==================== DESKTOP FULL-BLEED MAP & 4-CORNER OBJECTS (lg+) ==================== */}
      <main
        aria-label="桌面端手绘旅行规划桌面"
        className="hidden lg:block flex-1 relative w-full overflow-hidden"
      >
        {/* Full-Bleed Watercolor Map Canvas */}
        <div
          data-testid="desktop-map-stage"
          className="absolute inset-0 z-10 w-full h-full"
        >
          <FoldedParchmentMap
            trip={trip}
            role={role}
            mapDayFilter={mapDayFilter}
            onChangeMapDayFilter={handleChangeMapDayFilter}
            selectedItemId={selectedDesktopItemId}
            onSelectItem={setSelectedDesktopItemId}
            onToggleItemCompleted={onToggleItemCompleted}
            onEditItem={onEditItem}
            onOpenPollFromMap={() => openPlanner('polls')}
            onSelectSearchPlace={handleSelectSearchPlace}
            dimmed={activeDrawer !== null}
            variant="desktop"
          />
        </div>

        {/* 4 Tactile Scrapbook Objects Fixed at Viewport Corners */}
        {/* Top-Left (~22-23%): Vintage Boarding Pass */}
        <div className="absolute top-5 left-5 z-20 w-[274px] xl:w-[306px] hover:z-30">
          <BoardingPassCard
            trip={trip}
            onExpand={() => setActiveDrawer('boarding')}
          />
        </div>

        {/* Top-Right (~17-18%): Memo Sticky Note with Paperclip */}
        <div className="absolute top-5 right-5 z-20 w-[224px] xl:w-[248px] hover:z-30">
          <MemoPadCard
            trip={trip}
            currentMember={currentMember}
            onToggleMemo={onToggleMemo}
            onExpand={() => setActiveDrawer('memo')}
          />
        </div>

        {/* Bottom-Left (~16-17%): Top & Bottom Serrated Budget Receipt */}
        <div className="absolute bottom-4 left-5 z-20 w-[214px] xl:w-[238px] hover:z-30">
          <ReceiptBudgetCard
            trip={trip}
            onExpand={() => setActiveDrawer('receipt')}
          />
        </div>

        {/* Bottom-Right (~21-22%): Leather-Bound Spiral Planner Notebook */}
        <div className="absolute bottom-4 right-5 z-20 w-[274px] xl:w-[304px] hover:z-30">
          <SpiralPlannerCard
            trip={trip}
            mapDayFilter={mapDayFilter}
            selectedItemId={selectedDesktopItemId}
            onChangeMapDayFilter={handleChangeMapDayFilter}
            onFocusItem={(itemId) => {
              const target = trip.items.find((i) => i.id === itemId);
              if (target) setMapDayFilter(target.day);
              setSelectedDesktopItemId(itemId);
            }}
            onToggleItemCompleted={onToggleItemCompleted}
            onExpand={(mode) => openPlanner(mode ?? 'schedule')}
          />
        </div>
      </main>

      {/* ==================== MOBILE FULL-BLEED MAP + BOTTOM 2-ROW STACKED OBJECTS (<lg) ==================== */}
      <main
        aria-label="手机端手绘旅行规划地图"
        data-testid="mobile-fullscreen-stage"
        className="lg:hidden flex-1 relative w-full overflow-hidden"
      >
        {/* Full-Bleed Watercolor Map (~70%+ open view above bottom stacked desk objects) */}
        <div className="absolute inset-0 z-0">
          <FoldedParchmentMap
            trip={trip}
            role={role}
            mapDayFilter={mapDayFilter}
            onChangeMapDayFilter={handleChangeMapDayFilter}
            selectedItemId={selectedMobileItemId}
            onSelectItem={setSelectedMobileItemId}
            onToggleItemCompleted={onToggleItemCompleted}
            onEditItem={onEditItem}
            onOpenPollFromMap={() => openPlanner('polls')}
            onSelectSearchPlace={handleSelectSearchPlace}
            dimmed={activeDrawer !== null}
            variant="mobile"
          />
        </div>

        {/* Bottom Natural 2-Row Stacked Tactile Objects (Hidden on Mobile Input Focus / Keyboard Open) */}
        <div
          aria-label="底部旅行功能物件组"
          aria-hidden={hideMobileDeck}
          data-testid="mobile-bottom-object-stack"
          data-deck-hidden={hideMobileDeck ? 'true' : 'false'}
          className={`absolute inset-x-0 bottom-0 z-30 pointer-events-none px-2.5 pb-[max(8px,env(safe-area-inset-bottom))] transition-opacity duration-150 ${
            hideMobileDeck
              ? 'opacity-0 invisible [&_*]:!pointer-events-none'
              : 'opacity-100 visible'
          }`}
        >
          {/* Back Row: Left = Boarding Pass, Right = Serrated Receipt */}
          <div className="grid grid-cols-2 gap-2.5 items-end -mb-1.5 px-0.5">
            {/* Back-Left: Peeking Boarding Pass */}
            <div className="relative pointer-events-auto">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-lg bg-[#DECBA8] border border-[#49382C]/18 -rotate-[3.5deg] translate-y-0.5 shadow-sm pointer-events-none"
              />
              <button
                type="button"
                data-testid="mobile-edge-boarding"
                onClick={() => setActiveDrawer('boarding')}
                aria-label="展开登机牌与旅行资料"
                className="relative w-full min-h-[70px] rounded-lg bg-[#FCF8EE] border border-[#49382C]/22 shadow-[0_6px_16px_rgba(73,56,44,0.2)] px-2.5 pt-2 pb-3 text-left flex items-stretch gap-2 cursor-pointer active:opacity-95"
              >
                <div className="flex-1 min-w-0 leading-tight">
                  <div className="flex items-center gap-1">
                    <Plane className="w-3 h-3 text-[#6E5C50] shrink-0" />
                    <span className="font-serif text-[12px] font-bold text-[#3E2F25] truncate">
                      Boarding Pass
                    </span>
                  </div>
                  <p className="text-[10px] text-[#7D6A5B] mt-0.5">登机牌</p>
                  <p className="font-mono text-[9.5px] font-bold text-[#3E2F25] truncate mt-1">
                    DEST: {meta.cityEn} ({meta.airportCode})
                  </p>
                  <p className="font-mono text-[9px] text-[#7D6A5B] truncate">
                    {depDate.monthDay.replace('/', '.')} –{' '}
                    {arrDate.monthDay.replace('/', '.')} · {trip.members.length}人
                  </p>
                </div>
                {/* Mini Vertical Barcode */}
                <div
                  aria-hidden="true"
                  className="w-3.5 border-l border-dashed border-[#49382C]/22 pl-1.5 flex flex-col justify-between py-0.5 shrink-0"
                >
                  {[2, 1, 2, 1, 1, 2, 1, 2].map((h, i) => (
                    <span
                      key={i}
                      className="block w-full bg-[#3E2F25]/82"
                      style={{ height: `${h}px` }}
                    />
                  ))}
                </div>
              </button>
            </div>

            {/* Back-Right: Peeking Top-Serrated Budget Receipt */}
            <button
              type="button"
              data-testid="mobile-edge-receipt"
              onClick={() => setActiveDrawer('receipt')}
              aria-label="展开旅行预算收据"
              className="pointer-events-auto relative w-full text-left cursor-pointer active:opacity-95"
            >
              <div aria-hidden="true" className="receipt-jagged-top" />
              <div className="min-h-[64px] bg-[#FBF9F4] border-x border-[#49382C]/18 shadow-[0_6px_16px_rgba(73,56,44,0.18)] px-2.5 pt-1.5 pb-3 text-center">
                <span className="block font-serif text-[12px] font-bold text-[#3E2F25]">
                  Receipt
                </span>
                <span className="block text-[10px] text-[#7D6A5B]">
                  预算收据
                </span>
                <div className="mt-1 pt-1 border-t border-dashed border-[#49382C]/18 flex items-center justify-between text-[10px] font-mono">
                  <span className="text-[#705C4E]">总预算</span>
                  <span className="font-bold text-[#3E2F25] tabular-nums">
                    {formatCurrencyAmount(
                      receiptPreview.currency,
                      receiptPreview.total
                    )}
                  </span>
                </div>
              </div>
            </button>
          </div>

          {/* Front Row (Naturally overlapping bottom of Back Row): Left = Memo, Right = Leather Planner */}
          <div className="grid grid-cols-2 gap-2.5 items-end relative z-10">
            {/* Front-Left: Butter-Yellow Sticky Memo with Paperclip */}
            <div className="relative pointer-events-auto">
              <div
                aria-hidden="true"
                className="absolute inset-0 rounded-[3px] bg-[#D8BC8E] border border-[#49382C]/16 rotate-[2.2deg] translate-y-0.5 shadow-sm pointer-events-none"
              />
              {/* Mini Metallic Paperclip */}
              <svg
                viewBox="0 0 24 44"
                aria-hidden="true"
                className="w-4 h-7 absolute -top-3 left-2.5 z-20 pointer-events-none drop-shadow-xs -rotate-8"
                fill="none"
              >
                <path
                  d="M7 13 V33 C7 37.5 17 37.5 17 33 V10 C17 4.5 5 4.5 5 10 V29 C5 32 13 32 13 29 V14"
                  stroke="#5F5A54"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>

              <button
                type="button"
                data-testid="mobile-edge-memo"
                onClick={() => setActiveDrawer('memo')}
                aria-label="展开旅行备忘便利贴"
                className="relative w-full min-h-[72px] rounded-[3px] memo-sticky-paper memo-curled-corner px-2.5 py-2 text-left cursor-pointer active:opacity-95"
              >
                <div className="text-center leading-tight pb-1 border-b border-dashed border-[#49382C]/16">
                  <span className="block font-serif text-[12.5px] font-bold text-[#3E2F25]">
                    Memo
                  </span>
                  <span className="block text-[10px] text-[#7B6756]">
                    备忘录
                  </span>
                </div>
                {firstMemo ? (
                  <div className="mt-1.5 space-y-1">
                    <div className="flex items-center gap-1.5 text-[10.5px] text-[#3E2F25]">
                      <span
                        className={`w-3.5 h-3.5 rounded-[3px] border flex items-center justify-center shrink-0 ${
                          firstMemoTickedByMe
                            ? 'bg-[#6A8E5F] border-[#5C7756] text-[#FBF7EE]'
                            : 'bg-[#FBF7EE] border-[#49382C]/45'
                        }`}
                      >
                        {firstMemoTickedByMe && (
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        )}
                      </span>
                      <span
                        className={`truncate font-medium ${
                          firstMemoFullyDone ? 'line-through text-[#7B6956]' : ''
                        }`}
                      >
                        {firstMemo.text}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-1 pl-5">
                      <span className="flex items-center -space-x-1">
                        {firstMemoDoneMembers.slice(0, 4).map((m) => (
                          <span
                            key={m.id}
                            className="w-3.5 h-3.5 rounded-full text-[8px] font-bold text-[#FBF7EE] border border-[#FBF5D6] flex items-center justify-center"
                            style={{ backgroundColor: m.avatarBg }}
                          >
                            {m.name.slice(0, 1)}
                          </span>
                        ))}
                      </span>
                      <span className="font-mono text-[9.5px] font-semibold text-[#6F5C49] tabular-nums">
                        {formatPublicMemoProgress(
                          firstMemoDoneMembers.length,
                          trip.members.length
                        )}
                      </span>
                    </div>
                  </div>
                ) : (
                  <p className="mt-1.5 text-[10px] text-[#7D6A5B] text-center">
                    点击添加行前待办
                  </p>
                )}
              </button>
            </div>

            {/* Front-Right: Brown Leather Spiral Planner Notebook */}
            <div className="relative pointer-events-auto pl-1.5">
              <div
                aria-hidden="true"
                className="absolute inset-0 left-1 rounded-r-xl rounded-l-md leather-planner-cover rotate-[1.8deg] pointer-events-none"
              />
              {/* Mini Twin-Wire Spiral Coils */}
              <div
                aria-hidden="true"
                className="absolute left-0 top-2 bottom-2 w-3.5 flex flex-col justify-between z-20 pointer-events-none"
              >
                {[0, 1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className="w-3.5 h-[5px] rounded-full border border-[#493C34] bg-gradient-to-b from-[#ECE6DC] to-[#9E958C]"
                  />
                ))}
              </div>

              <button
                type="button"
                data-testid="mobile-edge-planner"
                onClick={() => openPlanner('schedule')}
                aria-label="展开螺旋行程笔记本"
                className="relative w-full min-h-[72px] rounded-r-lg rounded-l-xs bg-[#FBF6E8] border border-[#49382C]/22 shadow-[0_6px_16px_rgba(73,56,44,0.22)] pl-3.5 pr-2.5 py-2 text-center cursor-pointer active:opacity-95"
              >
                <span className="block font-serif text-[12.5px] font-bold text-[#3E2F25]">
                  Planner
                </span>
                <span className="block text-[10px] text-[#7D6A5B]">
                  行程笔记本
                </span>
                <div className="mt-1.5 pt-1 border-t border-dashed border-[#49382C]/16 flex items-center justify-center gap-1.5 font-mono text-[10.5px] font-bold text-[#3E2F25]">
                  <span>
                    {mapDayFilter === 'all'
                      ? `Day 1–${trip.daysCount}`
                      : `Day ${mapDayFilter}`}
                  </span>
                  {activePollCount > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full bg-[#EBF2E4] text-[#4C6846] text-[9.5px]">
                      {activePollCount}讨论
                    </span>
                  )}
                </div>
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* ==================== EXPANDED TACTILE OVERLAYS (Desktop Corner Zoom / Mobile Slide-Up) ==================== */}
      <DeskModuleDrawers
        activeDrawer={activeDrawer}
        plannerInitialMode={plannerInitialMode}
        pendingSearchPlace={pendingSearchPlace}
        onClearPendingSearchPlace={() => setPendingSearchPlace(null)}
        trip={trip}
        role={role}
        currentMember={currentMember}
        mapDayFilter={mapDayFilter}
        onChangeMapDayFilter={setMapDayFilter}
        onClose={handleCloseDrawer}
        onBackToTrips={onBackToTrips}
        onToggleRole={onToggleRole}
        onCopyInviteLink={onCopyInviteLink}
        onOpenAlbumNotice={onOpenAlbumNotice}
        onRequestLockTrip={onRequestLockTrip}
        onOpenPureSharePreview={onOpenPureSharePreview}
        onCopyPureShareLink={onCopyPureShareLink}
        onUpdateTripMeta={onUpdateTripMeta}
        onOpenAddItem={onOpenAddItem}
        onSaveDirectItem={onSaveDirectItem}
        onSubmitPollProposal={onSubmitPollProposal}
        onEditItem={onEditItem}
        onToggleItemCompleted={onToggleItemCompleted}
        onSetDayPrimaryItem={onSetDayPrimaryItem}
        onUpdateDailyNote={onUpdateDailyNote}
        onFocusMapItem={handleFocusItemFromPlannerOrReceipt}
        onOpenNewPoll={onOpenNewPoll}
        onVote={onVote}
        onAddComment={onAddComment}
        onToggleMemo={onToggleMemo}
        onAddMemo={onAddMemo}
        onDeletePrivateMemo={onDeletePrivateMemo}
      />
    </div>
  );
}
