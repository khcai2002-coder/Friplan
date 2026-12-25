import { useRef, type HTMLAttributes } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useT } from '../../i18n';
import { adjacentPage, type ShelfSections } from '../../utils/shelfUi';

export interface PlannerShelf {
  sections: ShelfSections;
  open: boolean;
  setOpen: (open: boolean) => void;
}

export function usePlannerNavigation(day: number | 'all', availableDays: number[], onChange: (day: number | 'all') => void, shelf: PlannerShelf) {
  const { t } = useT();
  const adjacent = (step: -1 | 1) => adjacentPage(shelf.open ? 'shelf' : day,
    availableDays.length, shelf.sections.length > 0, step);
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);
  function flip(step: -1 | 1) {
    const next = adjacent(step);
    if (next === 'shelf') return shelf.setOpen(true);
    if (next !== null) onChange(next);
  }
  const gestures: HTMLAttributes<HTMLElement> = {
    onPointerDown(e) {
      swiped.current = false;
      if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('dialog[open] dialog')) {
        start.current = null;
        return;
      }
      start.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
      // Capture on the original target so a tap still activates its button or link.
      (e.target as Element).setPointerCapture(e.pointerId);
    },
    onPointerCancel() { start.current = null; },
    onPointerUp(e) {
      const from = start.current;
      start.current = null;
      if (!from || e.pointerId !== from.id) return;
      const dx = e.clientX - from.x;
      if (Math.abs(dx) < 30 || Math.abs(dx) <= Math.abs(e.clientY - from.y)) return;
      swiped.current = true;
      flip(dx < 0 ? 1 : -1);
    },
    onClickCapture(e) {
      if (swiped.current && e.detail) {
        e.preventDefault();
        e.stopPropagation();
      }
    },
  };
  function arrow(step: -1 | 1, small = false) {
    const previous = step < 0;
    const next = adjacent(step);
    const label = next === 'shelf' ? t('desk.shelvedPlans') : next === 'all' ? t('common.all') : t(previous ? 'planner.prevDay' : 'planner.nextDay');
    const Icon = previous ? ChevronLeft : ChevronRight;
    return (
      <button type="button" aria-label={label}
        data-testid={`${small ? 'corner' : 'notebook'}-${previous ? 'prev' : 'next'}-day`}
        disabled={next === null} onClick={() => flip(step)}
        className={`grid shrink-0 place-items-center rounded-full enabled:cursor-pointer enabled:hover:bg-black/5 disabled:opacity-25 ${small ? 'size-7 lg:size-10' : 'size-11'}`}>
        <Icon size={small ? 17 : 26} strokeWidth={1.7} />
      </button>
    );
  }
  return { gestures, arrow, days: shelf.open ? [] : day === 'all' ? availableDays : [day] };
}
