import type { ItineraryItem, LocalPoll, Poll, PollProposal, Trip } from '../types/trip';
import { mergeAdoptedItems } from './polls.ts';

type Entry = { key: string; title: string; originalDay: number; adderId: string; adderName: string };
export type StopEntry = Entry & { group: 'deleted' | 'cancelledAfterVote' | 'outOfRange'; item: ItineraryItem };
type FailedEntry = Entry & { group: 'voteFailed'; poll: PollProposal };
export type ShelfEntry = StopEntry | FailedEntry;

type Schedule = Pick<Trip, 'items'> & Partial<Pick<Trip, 'daysCount'>>;
type Stop = Partial<Pick<ItineraryItem, 'day' | 'shelved' | 'cancelled' | 'fromPollId'>>;

export function isShelved(trip: Partial<Schedule>, item: Stop, restored?: Set<string | undefined>) {
  if (item.shelved || item.cancelled || (item.day ?? 1) > (trip.daysCount ?? Infinity)) return true;
  // Extending a shortened trip must not bring back a second copy.
  if (!item.fromPollId) return false;
  const source = `poll-${item.fromPollId}`;
  return restored?.has(source) ?? trip.items?.some(stop => stop.restoredFrom === source) ?? false;
}

export function visibleItems(trip: Schedule) {
  const restored = new Set(trip.items.map(item => item.restoredFrom));
  return trip.items.filter(item => !isShelved(trip, item, restored));
}

export function shelfGroups(trip: Pick<Trip, 'items' | 'polls' | 'daysCount' | 'members' | 'departed'>) {
  const groups = {
    deleted: [] as StopEntry[], voteFailed: [] as FailedEntry[],
    cancelledAfterVote: [] as StopEntry[], outOfRange: [] as StopEntry[],
  };
  const revived = new Set(trip.polls.map(p => p.revivedFrom));
  const restored = new Set(trip.items.map(i => i.restoredFrom));
  const polls = new Map(trip.polls.map(p => [p.id, p]));
  const people = [...trip.members, ...trip.departed];
  for (const poll of trip.polls) {
    if ((poll.status === 'rejected' || poll.status === 'expired') && !revived.has(poll.id)) {
      groups.voteFailed.push({
        group: 'voteFailed', key: `poll-${poll.id}`, title: poll.title, originalDay: poll.day,
        adderId: poll.proposerId, adderName: poll.proposerName, poll,
      });
    }
  }
  for (const item of mergeAdoptedItems(trip.items, trip.polls)) {
    if (item.fromPollId && restored.has(`poll-${item.fromPollId}`)) continue;
    const group = item.shelved ? 'deleted' : item.cancelled ? 'cancelledAfterVote'
      : item.day > trip.daysCount ? 'outOfRange' : null;
    if (!group) continue;
    const poll = item.fromPollId ? polls.get(item.fromPollId) : undefined;
    const adderId = poll?.proposerId ?? item.addedBy ?? people.find(m => m.name === item.createdBy)?.id ?? '';
    const adderName = poll?.proposerName ?? people.find(m => m.id === adderId)?.name ?? item.createdBy;
    groups[group].push({ group, key: item.id, title: item.title, originalDay: item.day, adderId, adderName, item });
  }
  const time = (entry: ShelfEntry) => entry.group === 'voteFailed' ? entry.poll.time : entry.item.time;
  for (const entries of Object.values(groups)) {
    entries.sort((a, b) => a.originalDay - b.originalDay || time(a).localeCompare(time(b), 'en', { numeric: true }));
  }
  return groups;
}

export type RestoreEdits = Partial<Pick<ItineraryItem,
  'day' | 'time' | 'title' | 'description' | 'costName' | 'costAmount' | 'currency' | 'category' | 'confirmed' | 'pendingNote' | 'location' | 'lat' | 'lng'>>;

export function buildRestoredItemFields({ item }: StopEntry, edits: RestoreEdits, restorerUid: string, daysCount = Infinity): ItineraryItem {
  const day = edits.day ?? item.day;
  if (!Number.isInteger(day) || day < 1 || day > daysCount) throw new RangeError('Invalid restore day');
  const fields = {
    day, time: edits.time ?? item.time, title: edits.title ?? item.title,
    description: edits.description ?? item.description, costName: edits.costName ?? item.costName ?? '',
    costAmount: edits.costAmount ?? item.costAmount, currency: edits.currency ?? item.currency,
    addedBy: restorerUid, createdBy: '', shelved: false,
  };
  const confirmed = edits.confirmed ?? item.confirmed;
  const details = {
    ...fields, category: edits.category ?? item.category, confirmed,
    pendingNote: confirmed === false ? ('pendingNote' in edits ? edits.pendingNote : item.pendingNote) : undefined,
  };
  if (!item.fromPollId) {
    return { ...item, ...details, ...(day !== item.day && { isDayPrimary: false }) };
  }
  return {
    ...details, id: `restored-${item.fromPollId}`, restoredFrom: `poll-${item.fromPollId}`,
    location: item.location, lat: item.lat, lng: item.lng,
  };
}

export function buildRevivedPoll(poll: Poll, restorerUid: string, name: string, now = Date.now(), memberCount = poll.memberCount): LocalPoll {
  const { day, time, title, location, description, costName, costAmount, currency, lat, lng, category } = poll;
  return {
    day, time, title, location, description, costName, costAmount, currency, lat, lng, category,
    id: `revive-${poll.id}`, revivedFrom: poll.id, proposerId: restorerUid, proposerName: name,
    memberCount, createdAt: now, comments: [], votes: { [restorerUid]: { choice: 'yes', votedAt: now } },
  };
}
