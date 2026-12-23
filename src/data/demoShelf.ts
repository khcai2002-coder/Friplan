import type { Member, Poll, Trip } from '../types/trip';
import { buildRestoredItemFields, buildRevivedPoll, isShelved, type RestoreEdits, type StopEntry } from '../utils/shelf.ts';
import { mergeAdoptedItems, presentPoll } from '../utils/polls.ts';
import { editable } from '../utils/tripAccess.ts';
import { sortItineraryItems } from '../utils/tripRules.ts';

function canRestore(trip: Trip, uid: string) {
  return editable(trip) && trip.members.some(member => member.id === uid);
}

export function restoreItem(trip: Trip, entry: StopEntry, edits: RestoreEdits, uid: string): Trip {
  if (!canRestore(trip, uid) || entry.item.fromPollId) return trip;
  const item = trip.items.find(stop => stop.id === entry.item.id);
  if (!item || !isShelved(trip, item)) return trip;
  const restored = buildRestoredItemFields({ ...entry, item }, edits, uid, trip.daysCount);
  return { ...trip, items: sortItineraryItems(trip.items.map(stop => stop === item ? restored : stop)) };
}

export function restorePollStop(trip: Trip, entry: StopEntry, edits: RestoreEdits, uid: string, now = Date.now()): Trip {
  if (!canRestore(trip, uid) || !entry.item.fromPollId) return trip;
  const restored = buildRestoredItemFields(entry, edits, uid, trip.daysCount);
  if (trip.items.some(stop => stop.id === restored.id || stop.restoredFrom === restored.restoredFrom)) return trip;
  return { ...trip, items: sortItineraryItems([...trip.items, { ...restored, createdAt: now }]) };
}

export function revivePoll(trip: Trip, poll: Poll, author: Pick<Member, 'id' | 'name'>, now = Date.now()): Trip {
  if (!canRestore(trip, author.id)) return trip;
  const revived = presentPoll(buildRevivedPoll(poll, author.id, author.name, now, trip.members.length), now);
  if (trip.polls.some(p => p.id === revived.id || p.revivedFrom === poll.id)) return trip;
  return {
    ...trip, polls: [revived, ...trip.polls],
    items: sortItineraryItems(mergeAdoptedItems(trip.items, [revived])),
  };
}
