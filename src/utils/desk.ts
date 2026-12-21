import type { Trip } from '../types/trip';

export function pickInitialTripId(
  trips: readonly Pick<Trip, 'id' | 'status'>[],
  lastOpenedId: string | null,
  activity: ReadonlyMap<string, number>,
) {
  if (lastOpenedId && trips.some(t => t.id === lastOpenedId)) return lastOpenedId;
  // Snapshot arrival order is arbitrary, including for older trips without timestamps.
  return [...trips].sort((a, b) =>
    (activity.get(b.id) ?? 0) - (activity.get(a.id) ?? 0) ||
    Number(b.status === 'active') - Number(a.status === 'active') ||
    a.id.localeCompare(b.id)
  )[0]?.id ?? '';
}

export function shouldShowEmptyDesk(loaded: boolean, tripCount: number, openingId: string) {
  return loaded && tripCount === 0 && !openingId;
}

export const bottomCards = {
  receipt: { position: 'left-0 bottom-3 rotate-2', paper: 'right-0 receipt-paper' },
  planner: { position: 'right-0 bottom-3 -rotate-3', paper: 'left-0 planner-notebook planner-ruled-lines rounded-l-xl' },
} as const;

export function clampPlannerDay(day: number | 'all', lastDay: number) {
  return Math.max(1, Math.min(day === 'all' ? 1 : day, lastDay));
}

export function deskSelection(daysCount: number, stops: { day: number }[], selected: number | 'all') {
  // A shortened trip can still have stops beyond its new end date.
  const count = Math.max(1, daysCount, ...stops.map(stop => stop.day));
  const availableDays = Array.from({ length: count }, (_, index) => index + 1);
  const day = selected !== 'all' && availableDays.includes(selected) ? selected : 'all';
  return { availableDays, day } as const;
}

type Rect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>;

export function cornerTransform(card: Rect, panel: Rect) {
  const x = card.left - panel.left + (card.width - panel.width) / 2;
  const y = card.top - panel.top + (card.height - panel.height) / 2;
  return `translate(${x}px, ${y}px) scale(${card.width / panel.width}, ${card.height / panel.height})`;
}
