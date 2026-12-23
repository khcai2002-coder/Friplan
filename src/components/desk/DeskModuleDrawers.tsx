import type { PlannerShelf } from './PlannerNavigation';
import type { ShelfEntry } from '../../utils/shelf';
import React, { useLayoutEffect, useRef } from 'react';
import { cornerTransform } from '../../utils/desk';
import { X } from 'lucide-react';
import type { ItineraryItem, Member, MemoItem, MemoOwners, Trip, UserRole } from '../../types/trip';
import type { TripMetaUpdatePayload } from '../TravelDeskWorkspace';
import { BoardingPassDrawer } from './drawers/BoardingPassDrawer';
import { ReceiptDrawer } from './drawers/ReceiptDrawer';
import { MemoDrawer } from './drawers/MemoDrawer';
import { PlannerDrawer } from './drawers/PlannerDrawer';

export type DeskDrawerType = 'boarding' | 'receipt' | 'memo' | 'planner' | null;
export type MemoTarget = { kind: 'pending' | 'poll'; id: string };

interface DeskModuleDrawersProps {
  shelf: PlannerShelf;
  onRestore: (entry: ShelfEntry) => void;
  toast: string | null;
  activeDrawer: DeskDrawerType;
  availableDays: number[];
  trip: Trip;
  role: UserRole;
  currentMember: Member;
  mapDayFilter: number | 'all';
  onChangeMapDayFilter: (day: number | 'all') => void;
  onClose: () => void;
  onBackToTrips: () => void;
  onToggleRole: () => void;
  onCopyInviteLink: (link: string) => Promise<boolean>;
  onOpenAlbumNotice: () => void;
  onMemberAction: (action: Member | 'delete' | 'leave') => Promise<void>;
  onEditMemo: (memo: MemoItem, text: string) => void;
  onOpenPureSharePreview: () => void;
  onCopyPureShareLink: () => void;
  onUpdateTripMeta: (patch: TripMetaUpdatePayload) => void;
  onOpenAddItem: (day?: number) => void;
  onEditItem: (item: ItineraryItem) => void;
  onCancelProposal: (item: ItineraryItem) => void;
  onDeleteItem: (itemId: string) => void;
  onSetDayPrimaryItem: (day: number, itemId: string) => void;
  memoTarget?: MemoTarget;
  onOpenMemo: (target: MemoTarget) => void;
  onBackToPlanner: (day: number, target?: MemoTarget) => void;
  onFocusMapItem: (itemId: string, day: number) => void;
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

export interface DrawerProps extends DeskModuleDrawersProps {
  shell: {
    originAnim: string;
    closeButton: React.ReactElement;
    render: (content: React.ReactNode) => React.ReactElement;
  } | null;
}

const drawerConfig = {
  boarding: {
    label: '登机牌',
    closeClassName: 'min-h-[38px] min-w-[38px] rounded-xl bg-[#F5EDDC]/12 text-[#F5EDDC] hover:bg-[#F5EDDC]/24 flex items-center justify-center cursor-pointer',
  },
  receipt: {
    label: '预算收据',
    closeClassName: 'min-h-[38px] min-w-[38px] rounded-xl text-[#705C4E] hover:bg-[#F5EDDC] flex items-center justify-center cursor-pointer',
  },
  memo: {
    label: '备忘录',
    closeClassName: 'ml-auto grid size-10 shrink-0 place-items-center rounded-full bg-black/5 hover:bg-black/10 cursor-pointer [&>svg]:size-5',
  },
  planner: {
    label: '螺旋笔记本',
    closeClassName: 'ml-auto size-11 rounded-full bg-black/5 hover:bg-black/10 grid place-items-center cursor-pointer shrink-0 [&>svg]:size-5',
  },
};

export function DeskModuleDrawers(props: DeskModuleDrawersProps) {
  const { activeDrawer, onClose } = props;

  const dialog = useRef<HTMLDialogElement>(null);
  const zoom = useRef<Animation | null>(null);

  const animatePanel = (direction: 'normal' | 'reverse') => {
    const card = document.getElementById(`desk-card-${activeDrawer}`);
    const panel = dialog.current?.querySelector('.desk-panel');
    if (!card || !panel || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return null;
    const transform = cornerTransform(card.getBoundingClientRect(), panel.getBoundingClientRect());
    return panel.animate([{ transform }, { transform: 'none' }], {
      direction, duration: 250, easing: 'ease-out', fill: 'both',
    });
  };

  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    node.showModal();
    zoom.current = animatePanel('normal');
    return () => {
      zoom.current?.cancel();
      zoom.current = null;
      node.close();
    };
  }, [activeDrawer]);

  useLayoutEffect(() => {
    if (!props.memoTarget) return;
    const row = dialog.current?.querySelector<HTMLElement>('[data-jump-target]');
    if (!row) return;
    row.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'center' });
    const ring = activeDrawer === 'planner' ? '0 0 0 3px #b45309' : 'inset 0 0 0 2px #b45309';
    row.animate([{ boxShadow: ring }, { boxShadow: ring, offset: 0.7 }, { boxShadow: 'none' }], 1800);
  }, [activeDrawer, props.memoTarget]);

  const shrink = () => {
    const animation = zoom.current;
    if (!animation) return onClose();
    if (animation.onfinish) return;
    if (animation.playState === 'finished') {
      // The panel may have resized after a page flip or orientation change.
      animation.cancel();
      zoom.current = animatePanel('reverse');
    } else {
      animation.reverse();
    }
    if (zoom.current) zoom.current.onfinish = onClose;
    else onClose();
  };

  const handleDrawerFocusCapture = (e: React.FocusEvent<HTMLDialogElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      if (typeof target.scrollIntoView === 'function') {
        const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth';
        target.scrollIntoView({ block: 'center', behavior });
        window.setTimeout(() => {
          if (document.activeElement === target) {
            target.scrollIntoView({ block: 'center', behavior });
          }
        }, 220);
      }
    }
  };

  const voting = activeDrawer === 'memo' && props.memoTarget?.kind === 'poll';
  const renderShell = (content: React.ReactNode) => (
    <dialog
      ref={dialog}
      aria-label={voting ? '投票' : activeDrawer ? drawerConfig[activeDrawer].label : undefined}
      onCancel={event => { event.preventDefault(); shrink(); }}
      data-testid={`desk-drawer-${activeDrawer}`}
      onFocusCapture={handleDrawerFocusCapture}
      className={`fixed inset-0 m-0 size-full max-w-none max-h-none open:flex items-center justify-center ${voting ? 'p-0' : 'p-2'} sm:p-5 overflow-clip text-espresso bg-[#49382C]/34 backdrop:bg-transparent`}
      onClick={event => { if (event.target === event.currentTarget) shrink(); }}
    >
      {content}
      {activeDrawer === 'planner' && props.toast && (
        <div role="status" className="pointer-events-none absolute bottom-6 rounded-2xl bg-espresso px-4 py-2 text-sm text-white">{props.toast}</div>
      )}
    </dialog>
  );

  const getShell = (drawer: NonNullable<DeskDrawerType>) => {
    if (drawer !== activeDrawer) return null;
    const { label, closeClassName } = drawerConfig[drawer];
    return {
      originAnim: 'desk-panel',
      closeButton: (
        <button type="button" onClick={shrink} aria-label={`收起${label}`} className={closeClassName}>
          <X className="w-4 h-4" />
        </button>
      ),
      render: renderShell,
    };
  };

  // Keep drawers mounted so closing one preserves its drafts and filters.
  return (
    <>
      <BoardingPassDrawer {...props} shell={getShell('boarding')} />
      <ReceiptDrawer {...props} shell={getShell('receipt')} />
      <MemoDrawer key={JSON.stringify([props.trip.id, props.currentMember.id])} {...props} shell={getShell('memo')} />
      <PlannerDrawer {...props} shell={getShell('planner')} />
    </>
  );
}
