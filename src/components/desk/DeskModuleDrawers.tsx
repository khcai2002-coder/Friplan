import React, { useEffect, useMemo } from 'react';
import { X } from 'lucide-react';
import type { ItineraryItem, Member, Trip, UserRole } from '../../types/trip';
import type { PendingSearchPlace } from './LiveMap';
import type {
  PollProposalPayload,
  TripMetaUpdatePayload,
} from '../TravelDeskWorkspace';
import { BoardingPassDrawer } from './drawers/BoardingPassDrawer';
import { ReceiptDrawer } from './drawers/ReceiptDrawer';
import { MemoDrawer } from './drawers/MemoDrawer';
import { PlannerDrawer } from './drawers/PlannerDrawer';

export type DeskDrawerType = 'boarding' | 'receipt' | 'memo' | 'planner' | null;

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

export interface DrawerProps extends DeskModuleDrawersProps {
  availableDays: number[];
  shell: {
    originAnim: string;
    closeButton: React.ReactElement;
    render: (content: React.ReactNode) => React.ReactElement;
  } | null;
}

const drawerConfig = {
  boarding: {
    originAnim: 'animate-mobile-sheet-up lg:animate-desk-zoom-tl',
    closeLabel: '收起登机牌返回地图',
    closeClassName: 'min-h-[38px] min-w-[38px] rounded-xl bg-[#F5EDDC]/12 text-[#F5EDDC] hover:bg-[#F5EDDC]/24 flex items-center justify-center cursor-pointer',
  },
  receipt: {
    originAnim: 'animate-mobile-sheet-up lg:animate-desk-zoom-bl',
    closeLabel: '收起预算收据',
    closeClassName: 'min-h-[38px] min-w-[38px] rounded-xl text-[#705C4E] hover:bg-[#F5EDDC] flex items-center justify-center cursor-pointer',
  },
  memo: {
    originAnim: 'animate-mobile-sheet-up lg:animate-desk-zoom-tr',
    closeLabel: '收起便利贴墙',
    closeClassName: 'min-h-[38px] min-w-[38px] rounded-xl bg-[#FBF7EE] border border-[#D8C4A4] text-[#49382C] hover:border-[#B85E47] flex items-center justify-center cursor-pointer',
  },
  planner: {
    originAnim: 'animate-mobile-sheet-up lg:animate-desk-zoom-br',
    closeLabel: '收起螺旋笔记本',
    closeClassName: 'min-h-[36px] min-w-[36px] rounded-xl bg-[#FBF7EE] border border-[#D8C4A4] text-[#49382C] hover:border-[#B85E47] flex items-center justify-center cursor-pointer shrink-0',
  },
};

export function DeskModuleDrawers(props: DeskModuleDrawersProps) {
  const { activeDrawer, onClose, trip } = props;

  useEffect(() => {
    if (!activeDrawer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeDrawer, onClose]);

  const availableDays = useMemo(() => {
    const count = Math.max(trip.daysCount, ...trip.items.map((i) => i.day), 1);
    return Array.from({ length: count }, (_, idx) => idx + 1);
  }, [trip.daysCount, trip.items]);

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

  const renderShell = (content: React.ReactNode) => (
    <div
      role="dialog"
      aria-modal="true"
      data-testid={`desk-drawer-${activeDrawer}`}
      onFocusCapture={handleDrawerFocusCapture}
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center p-2 sm:p-5 animate-desk-backdrop bg-[#49382C]/34"
      onClick={onClose}
    >
      {content}
    </div>
  );

  const getShell = (drawer: NonNullable<DeskDrawerType>) => {
    if (drawer !== activeDrawer) return null;
    const { originAnim, closeLabel, closeClassName } = drawerConfig[drawer];
    return {
      originAnim,
      closeButton: (
        <button type="button" onClick={onClose} aria-label={closeLabel} className={closeClassName}>
          <X className="w-4 h-4" />
        </button>
      ),
      render: renderShell,
    };
  };

  // Keep drawers mounted so closing one preserves its drafts and filters.
  const drawerProps = { ...props, availableDays };
  return (
    <>
      <BoardingPassDrawer {...drawerProps} shell={getShell('boarding')} />
      <ReceiptDrawer {...drawerProps} shell={getShell('receipt')} />
      <MemoDrawer {...drawerProps} shell={getShell('memo')} />
      <PlannerDrawer {...drawerProps} shell={getShell('planner')} />
    </>
  );
}
