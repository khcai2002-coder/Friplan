import { LOCALES, type Locale } from '../i18n/locales.ts';
import type { LegacyPoll, LocalPoll, Trip } from '../types/trip';

export const DEMO_SEED_KEY = 'friplan_demo_seed_v1';

export type SavedDemoTrip = Omit<Trip, 'polls'> & { polls: (LegacyPoll | LocalPoll)[] };

export type DemoSeedMarker = {
  locale: Locale;
  signature: string;
};

export function serializeDemoTrips(trips: (Trip | SavedDemoTrip)[]): string {
  const saved = trips.map(trip => ({
    ...trip,
    polls: trip.polls.map(poll => {
      const { status, remainingHours, remainingMinutes, yesVoterIds, noVoterIds, ...rest } =
        poll as LegacyPoll & Partial<LocalPoll>;
      void status; void remainingHours; void remainingMinutes; void yesVoterIds; void noVoterIds;
      return rest;
    }),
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
  savedSerialized: string | null | undefined;
  freshSerialized: string | null | undefined;
  marker: DemoSeedMarker | null;
}): boolean {
  const { savedSerialized, freshSerialized, marker } = input;
  if (!savedSerialized || !freshSerialized || !marker) return false;
  if (stableHash(savedSerialized) !== marker.signature) return false;
  return freshSerialized !== savedSerialized;
}

function isSavedLocalPoll(poll: LegacyPoll | LocalPoll): poll is LocalPoll {
  return (
    'votes' in poll &&
    typeof poll.votes === 'object' &&
    poll.votes !== null &&
    typeof poll.createdAt === 'number' &&
    Number.isFinite(poll.createdAt) &&
    typeof poll.memberCount === 'number' &&
    Number.isFinite(poll.memberCount)
  );
}

export function carryOverDemoPollState(
  freshTrips: SavedDemoTrip[],
  savedTrips: SavedDemoTrip[],
): SavedDemoTrip[] {
  const savedByTripId = new Map(savedTrips.map(trip => [trip.id, trip]));
  return freshTrips.map(freshTrip => {
    const savedTrip = savedByTripId.get(freshTrip.id);
    if (!savedTrip || !Array.isArray(savedTrip.polls)) return freshTrip;
    const savedPollsById = new Map(savedTrip.polls.map(poll => [poll.id, poll]));
    return {
      ...freshTrip,
      polls: freshTrip.polls.map(freshPoll => {
        const savedPoll = savedPollsById.get(freshPoll.id);
        if (!savedPoll || !isSavedLocalPoll(savedPoll)) return freshPoll;
        const { status, remainingHours, remainingMinutes, yesVoterIds, noVoterIds, ...freshBase } =
          freshPoll as LegacyPoll & Partial<LocalPoll>;
        void status; void remainingHours; void remainingMinutes; void yesVoterIds; void noVoterIds;
        const merged: LocalPoll = {
          ...freshBase,
          createdAt: savedPoll.createdAt,
          memberCount: savedPoll.memberCount,
          votes: savedPoll.votes,
          ...(savedPoll.changes !== undefined ? { changes: savedPoll.changes } : {}),
          ...(savedPoll.changesPending !== undefined ? { changesPending: savedPoll.changesPending } : {}),
          ...(savedPoll.votesPending !== undefined ? { votesPending: savedPoll.votesPending } : {}),
          ...(savedPoll.revivedFrom !== undefined ? { revivedFrom: savedPoll.revivedFrom } : {}),
        };
        return merged;
      }),
    };
  });
}

export function resolveDemoReseed<T extends Trip | SavedDemoTrip = SavedDemoTrip>(input: {
  readStorage: (key: string) => string | null;
  storageKey: string;
  markerKey?: string;
  buildFreshTrips: () => SavedDemoTrip[];
  normalizeTrips?: (trips: SavedDemoTrip[]) => T[];
}): T[] | null {
  const { readStorage, storageKey, markerKey = DEMO_SEED_KEY, buildFreshTrips, normalizeTrips } = input;
  let rawSaved: string | null;
  let rawMarker: string | null;
  try {
    rawSaved = readStorage(storageKey);
    rawMarker = readStorage(markerKey);
  } catch {
    return null;
  }
  const marker = parseDemoSeedMarker(rawMarker);
  if (!rawSaved || !marker || stableHash(rawSaved) !== marker.signature) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawSaved);
  } catch {
    return null;
  }
  if (!Array.isArray(parsed)) return null;
  const carried = carryOverDemoPollState(buildFreshTrips(), parsed as SavedDemoTrip[]);
  const fresh = (normalizeTrips ? normalizeTrips(carried) : carried) as T[];
  const freshSerialized = serializeDemoTrips(fresh);
  if (!shouldReseedDemoTrips({ savedSerialized: rawSaved, freshSerialized, marker })) return null;
  return fresh;
}

export type DemoReseedCommitResult =
  | { status: 'written' }
  | { status: 'skipped'; reloadTrips: SavedDemoTrip[] | null };

export function commitDemoReseed(input: {
  readStorage: (key: string) => string | null;
  writeStorage: (key: string, value: string) => void;
  storageKey: string;
  markerKey?: string;
  locale: Locale;
  serialized: string;
}): DemoReseedCommitResult {
  const { readStorage, writeStorage, storageKey, markerKey = DEMO_SEED_KEY, locale, serialized } = input;
  let rawSaved: string | null;
  let rawMarker: string | null;
  try {
    rawSaved = readStorage(storageKey);
    rawMarker = readStorage(markerKey);
  } catch {
    return { status: 'skipped', reloadTrips: null };
  }
  const marker = parseDemoSeedMarker(rawMarker);
  if (!rawSaved || !marker || stableHash(rawSaved) !== marker.signature) {
    let reloadTrips: SavedDemoTrip[] | null = null;
    if (rawSaved) {
      try {
        const parsed: unknown = JSON.parse(rawSaved);
        if (Array.isArray(parsed)) reloadTrips = parsed as SavedDemoTrip[];
      } catch {
        reloadTrips = null;
      }
    }
    return { status: 'skipped', reloadTrips };
  }
  writeStorage(storageKey, serialized);
  writeStorage(markerKey, formatDemoSeedMarker(locale, serialized));
  return { status: 'written' };
}
