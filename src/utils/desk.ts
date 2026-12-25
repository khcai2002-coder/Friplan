import { tr, type Translator } from '../i18n/translate.ts';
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
  receipt: { position: 'left-0 bottom-0 lg:left-6', paper: 'receipt-paper' },
  planner: { position: 'right-0 bottom-0 lg:right-6', paper: 'planner-notebook pl-4 lg:pl-5' },
} as const;

export function clampPlannerDay(day: number | 'all', lastDay: number) {
  return day === 'all' ? 'all' : Math.max(1, Math.min(day, lastDay));
}

export function adjacentPlannerDay(day: number | 'all', lastDay: number, step: -1 | 1) {
  const current = clampPlannerDay(day, lastDay);
  const next = (current === 'all' ? 0 : current) + step;
  if (next < 0 || next > lastDay) return null;
  return next === 0 ? 'all' : next;
}

export function plannerDayLabel(startDate: string, day: number) {
  const date = new Date(startDate + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() + day - 1);
  return Number.isNaN(date.getTime())
    ? `DAY ${day}`
    : tr('desk.plannerDayDate', { day, month: date.getUTCMonth() + 1, date: date.getUTCDate() });
}

export function headerStatusText(
  connected: boolean,
  hasTrip: boolean,
  count: number | undefined,
  sync: 'synced' | 'syncing' | 'error',
  t: Translator = tr,
): string {
  if (!connected) return t('header.offline');
  if (!hasTrip) return '';
  const n = count ?? 0;
  if (sync === 'synced') return t('header.onlineSynced', { n });
  return t(sync === 'error' ? 'header.onlineError' : 'header.onlineSyncing', { n });
}

export function deskSelection(daysCount: number, _stops: { day: number }[], selected: number | 'all') {
  const count = Math.max(1, daysCount);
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
