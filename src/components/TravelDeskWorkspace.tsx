import { useEffect, useState } from 'react';
import type {
  ItineraryIconKey,
  ItineraryItem,
  Member,
  Trip,
  UserRole,
} from '../types/trip';
import { isMobileKeyboardViewport } from '../utils/placeSearch';
import { DeskHeader } from './desk/DeskHeader';
import { DeskObjects } from './desk/DeskObjects';
import {
  LiveMap,
  type MapSearchSelection,
  type PendingSearchPlace,
} from './desk/LiveMap';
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
  lat: number;
  lng: number;
}

interface TravelDeskWorkspaceProps {
  trip: Trip;
  isEditingItem: boolean;
  role: UserRole;
  currentMember: Member;
  onBackToTrips: () => void;
  onToggleRole: () => void;
  onCopyInviteLink: (link: string) => void;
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
  isEditingItem,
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
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 64rem)').matches);
  useEffect(() => {
    const breakpoint = window.matchMedia('(min-width: 64rem)');
    const update = () => setDesktop(breakpoint.matches);
    breakpoint.addEventListener('change', update);
    return () => breakpoint.removeEventListener('change', update);
  }, []);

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
    setSelectedItemId(null);
  }, [trip.id, trip.destination]);

  useEffect(() => {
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
    setSelectedItemId(null);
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
      setSelectedItemId(selection.item.id);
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
    setSelectedItemId(itemId);
  };

  return (
    <div className="h-[100dvh] overflow-hidden flex flex-col bg-[#DFD3BA]">
      <DeskHeader
        trip={trip}
        role={role}
        currentMember={currentMember}
        onBackToTrips={onBackToTrips}
        onToggleRole={onToggleRole}
      />

      <main aria-label="旅行规划桌面" className="relative flex flex-col min-h-0 flex-1">
        <div
          className="relative min-h-0 flex-1"
          data-testid={desktop ? 'desktop-map-stage' : 'mobile-fullscreen-stage'}
        >
          <LiveMap
            trip={trip}
            role={role}
            mapDayFilter={mapDayFilter}
            onChangeMapDayFilter={handleChangeMapDayFilter}
            selectedItemId={selectedItemId}
            onSelectItem={setSelectedItemId}
            onToggleItemCompleted={onToggleItemCompleted}
            onEditItem={onEditItem}
            onOpenPollFromMap={() => openPlanner('polls')}
            onSelectSearchPlace={handleSelectSearchPlace}
            dimmed={activeDrawer !== null}
            variant={desktop ? 'desktop' : 'mobile'}
          />
        </div>
        <DeskObjects
          trip={trip}
          currentMember={currentMember}
          onToggleMemo={onToggleMemo}
          onVote={onVote}
          desktop={desktop}
          hidden={!desktop && hideMobileDeck}
          onOpen={drawer => drawer === 'planner' ? openPlanner() : setActiveDrawer(drawer)}
        />
      </main>

      {/* Hide the drawer during edits, retaining its day and leaving map edits on the map. */}
      <DeskModuleDrawers
        activeDrawer={isEditingItem ? null : activeDrawer}
        plannerInitialMode={plannerInitialMode}
        pendingSearchPlace={pendingSearchPlace}
        onClearPendingSearchPlace={() => setPendingSearchPlace(null)}
        trip={trip}
        role={role}
        currentMember={currentMember}
        mapDayFilter={mapDayFilter}
        onChangeMapDayFilter={handleChangeMapDayFilter}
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
        onEditItem={item => {
          setPlannerInitialMode('schedule');
          onEditItem(item);
        }}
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
