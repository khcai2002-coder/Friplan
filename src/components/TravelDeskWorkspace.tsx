import type { CostChange } from '../firebase/costData';
import type { ShelfEntry } from '../utils/shelf';
import type { ShelfSections } from '../utils/shelfUi';
import { useEffect, useMemo, useState, type ComponentProps } from 'react';
import type {
  ItineraryIconKey,
  ItineraryItem,
  Member,
  MemoItem,
  MemoOwners,
  Trip,
  UserRole,
} from '../types/trip';
import { isMobileKeyboardViewport } from '../utils/placeSearch';
import { useT } from '../i18n';
import { clampPlannerDay, deskSelection } from '../utils/desk';
import { AddOrEditItemModal } from './Modals';
import { DeskHeader } from './desk/DeskHeader';
import { DeskObjects } from './desk/DeskObjects';
import {
  EmptyMap,
  LiveMap,
  type PendingSearchPlace,
} from './desk/LiveMap';
import {
  DeskModuleDrawers,
  type DeskDrawerType,
  type MemoTarget,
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
  sections: ShelfSections;
  onRestore: (entry: ShelfEntry) => void;
  toast: string | null;
  trip: Trip;
  itemForm?: Omit<ComponentProps<typeof AddOrEditItemModal>, 'trip' | 'currentMember' | 'onBackToPlanner' | 'onCloseNotebook'>;
  mapDayFilter: number | 'all';
  setMapDayFilter: (day: number | 'all') => void;
  role: UserRole;
  currentMember: Member;
  boarding: boolean;
  onBoarding: (history: boolean, fromFolder?: boolean) => void;
  onDemoLogout: () => void;
  onToggleRole: () => void;
  onCopyInviteLink: (link: string) => Promise<boolean>;
  trips: Trip[];
  onRequestLockTrip: () => void;
  onCostChange: (change: CostChange) => Promise<void>;
  onEditMemo: (memo: MemoItem, text: string) => void;
  onShare: () => void;
  onCopyPureShareLink: () => Promise<string | undefined>;
  onOpenAddItem: (day: number, place?: PendingSearchPlace) => void;
  onEditItem: (item: ItineraryItem) => void;
  onCancelProposal: (item: ItineraryItem) => void;
  onDeleteItem: (itemId: string) => void;
  onSetDayPrimaryItem: (day: number, itemId: string) => void;
  onVote: (pollId: string, choice: 'yes' | 'no') => void;
  onAddComment: (pollId: string, content: string) => void;
  onToggleMemo: (memo: MemoItem) => void;
  onAddMemo: (
    scope: 'public' | 'private',
    text: string,
    owners: MemoOwners,
    reminderTime?: string
  ) => void;
  onDeleteMemo: (memo: MemoItem) => void;
}

function useDesktop() {
  const [desktop, setDesktop] = useState(() => window.matchMedia('(min-width: 64rem)').matches);
  useEffect(() => {
    const breakpoint = window.matchMedia('(min-width: 64rem)');
    const update = () => setDesktop(breakpoint.matches);
    breakpoint.addEventListener('change', update);
    return () => breakpoint.removeEventListener('change', update);
  }, []);
  return desktop;
}

export function EmptyTravelDesk({ empty, failed, onCreate, boarding, onDemoLogout, historyCount, onHistory }: {
  historyCount: number; onHistory: () => void;
  boarding: boolean; onDemoLogout: () => void; empty: boolean; failed: boolean; onCreate: () => void;
}) {
  const { t } = useT();
  const desktop = useDesktop();
  return (
    <div className="h-[calc(100dvh-var(--test-banner-h,0px))] overflow-hidden flex flex-col bg-cream">
      <DeskHeader historyCount={historyCount} onHistory={empty && historyCount ? onHistory : undefined}
        onBoarding={empty ? onCreate : undefined} onDemoLogout={onDemoLogout} />
      <main aria-label={t('desk.workspaceAria')} className="relative flex-1 grid place-items-center">
        {empty ? <>
          <EmptyMap signedIn />
          <DeskObjects desktop={desktop} onCreate={onCreate} activeDrawer={boarding ? 'boarding' : null} />
        </> : failed ? (
          <button type="button" className="min-h-11 underline" onClick={() => location.reload()}>
            {t('desk.loadTripsRetry')}
          </button>
        ) : <p role="status">{t('ticket.loadingTrip')}</p>}
      </main>
    </div>
  );
}

export function TravelDeskWorkspace({
  trip,
  itemForm, sections, onRestore, toast,
  mapDayFilter: requestedDay,
  setMapDayFilter,
  role,
  currentMember,
  boarding, onBoarding,
  onDemoLogout,
  onToggleRole,
  onCopyInviteLink,
  onRequestLockTrip, trips, onCostChange, onEditMemo, onShare, onCopyPureShareLink,
  onOpenAddItem,
  onEditItem,
  onCancelProposal,
  onDeleteItem,
  onSetDayPrimaryItem,
  onVote,
  onAddComment,
  onToggleMemo,
  onAddMemo,
  onDeleteMemo,
}: TravelDeskWorkspaceProps) {
  const { t } = useT();
  const [shelfOpen, setShelfOpen] = useState(false);
  const shelf = { sections, open: shelfOpen && sections.length > 0, setOpen: setShelfOpen };
  useEffect(() => { if (!sections.length) setShelfOpen(false); }, [sections.length]);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<Exclude<DeskDrawerType, 'boarding'>>(null);
  const [memoTarget, setMemoTarget] = useState<MemoTarget>();
  const { availableDays, day } = useMemo(
    () => deskSelection(trip.daysCount, [...trip.items, ...trip.polls.filter(p => p.status === 'active')], requestedDay),
    [trip.daysCount, trip.items, trip.polls, requestedDay]
  );
  const mapDayFilter = activeDrawer === 'planner' ? clampPlannerDay(requestedDay, availableDays.length) : day;
  useEffect(() => {
    if (requestedDay !== mapDayFilter) {
      setMapDayFilter(mapDayFilter);
      setSelectedItemId(null);
    }
  }, [requestedDay, mapDayFilter, setMapDayFilter]);

  const desktop = useDesktop();

  const [isMobileInputFocused, setIsMobileInputFocused] = useState(false);
  const [isKeyboardViewportOpen, setIsKeyboardViewportOpen] = useState(false);

  useEffect(() => {
    setShelfOpen(false);
    setMapDayFilter('all');
    setSelectedItemId(null);
  }, [trip.id, trip.destination, setMapDayFilter]);

  useEffect(() => {
    setActiveDrawer(null);
  }, [trip.id]);

  // Mobile keyboard & input-focus guard: hide corner cards whenever any text input/textarea is focused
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

  const hideMobileCards = isMobileInputFocused || isKeyboardViewportOpen;

  const handleChangeMapDayFilter = (nextDay: number | 'all') => {
    setShelfOpen(false);
    setMapDayFilter(nextDay);
    setSelectedItemId(null);
  };

  const handleCloseDrawer = () => {
    setActiveDrawer(null);
  };

  const openMemo = (target: MemoTarget) => {
    setMemoTarget(target);
    setActiveDrawer('memo');
  };

  const handleBackToPlanner = (day: number | 'all', target?: MemoTarget) => {
    handleChangeMapDayFilter(day);
    setMemoTarget(target);
    setActiveDrawer('planner');
  };

  const handleFocusItemFromPlannerOrReceipt = (itemId: string, day: number) => {
    setShelfOpen(false);
    setMapDayFilter(day);
    setSelectedItemId(itemId);
  };

  return (
    <div className="h-[calc(100dvh-var(--test-banner-h,0px))] overflow-hidden flex flex-col bg-[#DFD3BA]">
      <DeskHeader
        trip={trip}
        role={role}
        currentMember={currentMember}
        onBoarding={() => onBoarding(false)} onHistory={() => onBoarding(!trip.isHistory, true)}
        onDemoLogout={onDemoLogout}
        onCopyInviteLink={onCopyInviteLink}
        onOpenPureSharePreview={onShare}
        onCopyPureShareLink={onCopyPureShareLink}
        trips={trips} onRequestLockTrip={onRequestLockTrip}
        onToggleRole={onToggleRole}
      />

      <main aria-label={t('desk.workspaceAria')} className="relative flex flex-col min-h-0 flex-1">
        <div
          className="relative min-h-0 flex-1"
          data-testid={desktop ? 'desktop-map-stage' : 'mobile-fullscreen-stage'}
        >
          <LiveMap
            memberId={currentMember.id}
            trip={trip}
            mapDayFilter={mapDayFilter}
            onChangeMapDayFilter={handleChangeMapDayFilter}
            selectedItemId={selectedItemId}
            onSelectItem={setSelectedItemId}
            onDeleteItem={onDeleteItem}
            onSetDayPrimaryItem={onSetDayPrimaryItem}
            onEditItem={onEditItem}
            onCancelProposal={onCancelProposal}
            onOpenMemo={openMemo}
            searchPreview={itemForm?.initialPlace}
            onSelectSearchPlace={trip.isHistory || trip.deleting ? undefined : place => {
              setSelectedItemId(null);
              onOpenAddItem(mapDayFilter === 'all' ? 1 : mapDayFilter, place);
            }}
            availableDays={availableDays}
            variant={desktop ? 'desktop' : 'mobile'}
          />
        </div>
        <DeskObjects
          shelf={shelf}
          trip={trip}
          onToggleMemo={onToggleMemo}
          mapDayFilter={mapDayFilter}
          currentMember={currentMember}
          activeDrawer={boarding ? 'boarding' : activeDrawer}
          desktop={desktop}
          hidden={!desktop && hideMobileCards}
          availableDays={availableDays}
          onChangeDay={handleChangeMapDayFilter}
          onOpen={drawer => {
            if (drawer === 'boarding') return onBoarding(trip.isHistory);
            setMemoTarget(undefined);
            if (drawer === 'planner') setSelectedItemId(null);
            setActiveDrawer(drawer);
          }}
        />
      </main>

      {/* Hide the drawer during edits, retaining its day and leaving map edits on the map. */}
      <DeskModuleDrawers
        shelf={shelf} onRestore={onRestore} toast={toast}
        availableDays={availableDays}
        activeDrawer={itemForm ? null : activeDrawer}
        trip={trip}
        role={role}
        currentMember={currentMember}
        mapDayFilter={mapDayFilter}
        onChangeMapDayFilter={handleChangeMapDayFilter}
        onClose={handleCloseDrawer}
        onCostChange={onCostChange}
        onEditMemo={onEditMemo}
        onOpenAddItem={(day) => onOpenAddItem(day ?? (mapDayFilter === 'all' ? 1 : mapDayFilter))}
        onEditItem={onEditItem}
        onCancelProposal={onCancelProposal}
        onDeleteItem={onDeleteItem}
        onSetDayPrimaryItem={onSetDayPrimaryItem}
        memoTarget={memoTarget}
        onOpenMemo={openMemo}
        onBackToPlanner={handleBackToPlanner}
        onFocusMapItem={handleFocusItemFromPlannerOrReceipt}
        onVote={onVote}
        onAddComment={onAddComment}
        onToggleMemo={onToggleMemo}
        onAddMemo={onAddMemo}
        onDeleteMemo={onDeleteMemo}
      />
      {itemForm && (
        <AddOrEditItemModal {...itemForm} trip={trip} currentMember={currentMember}
          onSaveDirect={payload => {
            if (itemForm.restoreGroup) handleChangeMapDayFilter(payload.day);
            itemForm.onSaveDirect(payload);
          }}
          onBackToPlanner={activeDrawer === 'planner'
            ? (day) => !itemForm.restoreGroup && handleBackToPlanner(mapDayFilter === 'all' ? 'all' : day)
            : undefined}
          onCloseNotebook={handleCloseDrawer} />
      )}
    </div>
  );
}
