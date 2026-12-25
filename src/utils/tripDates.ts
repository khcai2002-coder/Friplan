import { tr } from '../i18n/translate.ts';

type TripDatesResult = { ok: true; days: number } | { ok: false; error: string };

function parseDate(value: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return null;
  const date = new Date(value + 'T00:00:00Z');
  // Reject dates JavaScript rolls into the next month.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return null;
  return date.getTime();
}

export function validateTripDates(start: string, end: string): TripDatesResult {
  const departure = parseDate(start);
  const arrival = parseDate(end);
  if (departure === null || arrival === null) {
    return { ok: false, error: tr('tripDates.invalidDates') };
  }
  if (arrival < departure) return { ok: false, error: tr('tripDates.endBeforeStart') };
  const days = (arrival - departure) / 86_400_000 + 1;
  if (days > 60) return { ok: false, error: tr('tripDates.tooLong') };
  return { ok: true, days };
}
