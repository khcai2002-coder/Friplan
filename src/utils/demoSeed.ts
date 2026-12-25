import { LOCALES, type Locale } from '../i18n/locales.ts';
import type { Trip } from '../types/trip';

export const DEMO_SEED_KEY = 'friplan_demo_seed_v1';

export type DemoSeedMarker = {
  locale: Locale;
  signature: string;
};

export function serializeDemoTrips(trips: Trip[]): string {
  const saved = trips.map(trip => ({
    ...trip,
    polls: trip.polls.map(({ status, remainingHours, remainingMinutes, yesVoterIds, noVoterIds, ...poll }) => poll),
  }));
  return JSON.stringify(saved);
}

export function stableHash(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 0x01000193);
    h2 = Math.imul(h2 ^ (code + i), 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}-${input.length}`;
}

export function formatDemoSeedMarker(locale: Locale, savedSerialized: string): string {
  const marker: DemoSeedMarker = { locale, signature: stableHash(savedSerialized) };
  return JSON.stringify(marker);
}

export function parseDemoSeedMarker(raw: string | null | undefined): DemoSeedMarker | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<DemoSeedMarker>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.locale !== 'string' || !LOCALES.some(item => item.code === parsed.locale)) return null;
    if (typeof parsed.signature !== 'string' || !parsed.signature) return null;
    return { locale: parsed.locale as Locale, signature: parsed.signature };
  } catch {
    return null;
  }
}

export function shouldReseedDemoTrips(input: {
  savedSerialized: string;
  marker: DemoSeedMarker | null;
  locale: Locale;
}): boolean {
  const { savedSerialized, marker, locale } = input;
  if (!marker) return false;
  if (marker.locale === locale) return false;
  return stableHash(savedSerialized) === marker.signature;
}
