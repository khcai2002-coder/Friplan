import { useRef, type HTMLAttributes } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { adjacentPlannerDay } from '../../utils/desk';

export function usePlannerNavigation(day: number | 'all', availableDays: number[], onChange: (day: number | 'all') => void) {
  const lastDay = availableDays.length;
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  const swiped = useRef(false);
  function flip(step: -1 | 1) {
    const next = adjacentPlannerDay(day, lastDay, step);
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
    const Icon = previous ? ChevronLeft : ChevronRight;
    return (
      <button type="button" aria-label={previous ? day === 1 ? '全部' : '前一天' : '后一天'}
        data-testid={`${small ? 'corner' : 'notebook'}-${previous ? 'prev' : 'next'}-day`}
        disabled={adjacentPlannerDay(day, lastDay, step) === null} onClick={() => flip(step)}
        className={`grid shrink-0 place-items-center rounded-full enabled:cursor-pointer enabled:hover:bg-black/5 disabled:opacity-25 ${small ? 'size-7 lg:size-10' : 'size-11'}`}>
        <Icon size={small ? 17 : 26} strokeWidth={1.7} />
      </button>
    );
  }
  return { gestures, arrow, days: day === 'all' ? availableDays : [day] };
}
