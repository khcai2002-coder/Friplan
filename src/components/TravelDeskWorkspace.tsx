import { useEffect, useState } from 'react';
import type {
  ItineraryIconKey,
  ItineraryItem,
  Member,
  MemoOwners,
  Trip,
  UserRole,
} from '../types/trip';
import { isMobileKeyboardViewport } from '../utils/placeSearch';
import { DeskHeader } from './desk/DeskHeader';
import { DeskObjects } from './desk/DeskObjects';
import {
  LiveMap,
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
  costName?: string;
  costAmount: number;
  currency: string;
  category: ItineraryItem['category'];
  icon?: ItineraryIconKey;
  lat: number;
  lng: number;
}

interface TravelDeskWorkspaceProps {
  trip: Trip;
  searchPreview?: PendingSearchPlace;
  isEditingItem: boolean;
  mapDayFilter: number | 'all';
  setMapDayFilter: (day: number | 'all') => void;
  onConfirmItem: (item: ItineraryItem) => void;
  role: UserRole;
  currentMember: Member;
  onBackToTrips: () => void;
  onToggleRole: () => void;
  onCopyInviteLink: (link: string) => Promise<boolean>;
  onOpenAlbumNotice: () => void;
  onRequestLockTrip: () => void;
  onOpenPureSharePreview: () => void;
  onCopyPureShareLink: () => void;
  onUpdateTripMeta: (patch: TripMetaUpdatePayload) => void;
  onOpenAddItem: (day: number, place?: PendingSearchPlace) => void;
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
    owners: MemoOwners,
    reminderTime?: string
  ) => void;
  onDeletePrivateMemo: (memoId: string) => void;
}

export function TravelDeskWorkspace({
  trip,
  searchPreview,
  isEditingItem,
  mapDayFilter,
  setMapDayFilter,
  onConfirmItem,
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
  const [isMobileInputFocused, setIsMobileInputFocused] = useState(false);
  const [isKeyboardViewportOpen, setIsKeyboardViewportOpen] = useState(false);

  useEffect(() => {
    setMapDayFilter('all');
    setSelectedItemId(null);
  }, [trip.id, trip.destination, setMapDayFilter]);

  useEffect(() => {
    setActiveDrawer(null);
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
            memberId={currentMember.id}
            trip={trip}
            role={role}
            mapDayFilter={mapDayFilter}
            onChangeMapDayFilter={handleChangeMapDayFilter}
            selectedItemId={selectedItemId}
            onSelectItem={setSelectedItemId}
            onToggleItemCompleted={onToggleItemCompleted}
            onConfirmItem={onConfirmItem}
            onEditItem={onEditItem}
            onOpenPollFromMap={() => openPlanner('polls')}
            searchPreview={searchPreview}
            onSelectSearchPlace={trip.status === 'locked' ? undefined : place => {
              setSelectedItemId(null);
              onOpenAddItem(mapDayFilter === 'all' ? 1 : mapDayFilter, place);
            }}
            dimmed={activeDrawer !== null}
            variant={desktop ? 'desktop' : 'mobile'}
          />
        </div>
        <DeskObjects
          trip={trip}
          mapDayFilter={mapDayFilter}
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
        onOpenAddItem={(day) => onOpenAddItem(day ?? (mapDayFilter === 'all' ? 1 : mapDayFilter))}
        onConfirmItem={onConfirmItem}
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
