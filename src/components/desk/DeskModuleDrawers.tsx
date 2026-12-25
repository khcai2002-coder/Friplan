import type { CostChange } from '../../firebase/costData';
import type { PlannerShelf } from './PlannerNavigation';
import type { ShelfEntry } from '../../utils/shelf';
import React, { useLayoutEffect, useRef } from 'react';
import { useT } from '../../i18n';
import { cornerTransform } from '../../utils/desk';
import { X } from 'lucide-react';
import type { ItineraryItem, Member, MemoItem, MemoOwners, Trip, UserRole } from '../../types/trip';
import type { BoardingProps } from './drawers/BoardingPassDrawer';
import { ReceiptDrawer } from './drawers/ReceiptDrawer';
import { MemoDrawer } from './drawers/MemoDrawer';
import { PlannerDrawer } from './drawers/PlannerDrawer';

export type DeskDrawerType = 'boarding' | 'receipt' | 'memo' | 'planner' | null;
export type MemoTarget = { kind: 'pending' | 'poll'; id: string };

const BoardingPassDrawer = React.lazy(() => import('./drawers/BoardingPassDrawer'));

interface DeskModuleDrawersProps {
  shelf: PlannerShelf;
  onRestore: (entry: ShelfEntry) => void;
  toast: string | null;
  activeDrawer: Exclude<DeskDrawerType, 'boarding'>;
  availableDays: number[];
  trip: Trip;
  role: UserRole;
  currentMember: Member;
  mapDayFilter: number | 'all';
  onChangeMapDayFilter: (day: number | 'all') => void;
  onClose: () => void;
  onCostChange: (change: CostChange) => Promise<void>;
  onEditMemo: (memo: MemoItem, text: string) => void;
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

export type DrawerProps<T = DeskModuleDrawersProps> = T & {
  shell: {
    originAnim: string;
    closeButton: React.ReactElement;
    render: (content: React.ReactNode) => React.ReactElement;
  } | null;
}

const drawerConfig = {
  receipt: {
    labelKey: 'desk.receiptDrawer' as const,
    closeKey: 'desk.collapseReceipt' as const,
    closeClassName: 'min-h-[38px] min-w-[38px] rounded-xl text-[#705C4E] hover:bg-[#F5EDDC] flex items-center justify-center cursor-pointer',
  },
  memo: {
    labelKey: 'desk.memo' as const,
    closeKey: 'desk.collapseMemo' as const,
    closeClassName: 'ml-auto grid size-10 shrink-0 place-items-center rounded-full bg-black/5 hover:bg-black/10 cursor-pointer [&>svg]:size-5',
  },
  planner: {
    labelKey: 'desk.plannerDrawer' as const,
    closeKey: 'desk.collapsePlanner' as const,
    closeClassName: 'ml-auto size-11 rounded-full bg-black/5 hover:bg-black/10 grid place-items-center cursor-pointer shrink-0 [&>svg]:size-5',
  },
};

// Boarding lives alongside the keyed desk, so switching trips preserves the stack and its animation.
export function DeskModuleDrawers(props: DeskModuleDrawersProps | BoardingProps) {
  if (props.activeDrawer === 'boarding') {
    return <React.Suspense fallback={null}><BoardingPassDrawer {...props} shell={null} /></React.Suspense>;
  }
  return <DeskPanels {...props} />;
}

function DeskPanels(props: DeskModuleDrawersProps) {
  const { t } = useT();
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
      aria-label={voting ? t('vote.title') : activeDrawer ? t(drawerConfig[activeDrawer].labelKey) : undefined}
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

  const getShell = (drawer: keyof typeof drawerConfig) => {
    if (drawer !== activeDrawer) return null;
    const { closeKey, closeClassName } = drawerConfig[drawer];
    return {
      originAnim: 'desk-panel',
      closeButton: (
        <button type="button" onClick={shrink} aria-label={t(closeKey)} className={closeClassName}>
          <X className="w-4 h-4" />
        </button>
      ),
      render: renderShell,
    };
  };

  // Keep drawers mounted so closing one preserves its drafts and filters.
  return (
    <>
      <ReceiptDrawer key={JSON.stringify([props.trip.id, props.currentMember.id, activeDrawer])} {...props} shell={getShell('receipt')} />
      <MemoDrawer key={JSON.stringify([props.trip.id, props.currentMember.id])} {...props} shell={getShell('memo')} />
      <PlannerDrawer {...props} shell={getShell('planner')} />
    </>
  );
}
