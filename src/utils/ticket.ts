import { getLocale } from '../i18n/locales.ts';
import { tr, type Translator } from '../i18n/translate.ts';
import type { Destination } from '../data/destinations.ts';
import type { Member, Trip, UserRole } from '../types/trip';
import { shelfGroups } from './shelf.ts';
import {
  calculateTripDaysInclusive, canDeleteTrip, canLeaveTrip, canRemoveMember, editable, isHistoryTrip,
} from './tripRules.ts';
import { formatBoardingPassDate, getTicketCountryMeta, splitDestination } from './tripTicketMeta.ts';
import { cityLabel, countryLabel } from './destinationLabel.ts';

export const dayCountOf = calculateTripDaysInclusive;

function finished(trip: Trip) {
  return trip.isHistory || isHistoryTrip(trip);
}

// Firestore member ids are UIDs. Demo additions retain their source key under a new local id.
export function companionKey(person: Pick<Member, 'id' | 'name'>) {
  return person.id?.replace(/^demo\//, '') || person.name.trim();
}

export function ticketMember(trip: Trip, memberId: string) {
  const key = companionKey({ id: memberId, name: '' });
  return trip.members.find(m => companionKey(m) === key);
}

export function ticketModel(trip: Trip, memberId: string) {
  const { country, city } = getTicketCountryMeta(trip.destination);
  const displayCountry = countryLabel(country);
  const displayCity = cityLabel(city);
  const organizer = trip.members.find(m => m.role === 'organizer');
  const others = trip.members.filter(m => m !== organizer)
    .sort((a, b) => (a.joinedAt ?? Number.MAX_SAFE_INTEGER) - (b.joinedAt ?? Number.MAX_SAFE_INTEGER));
  const avatars = organizer ? [organizer, ...others.slice(0, 3)] : others.slice(0, 4);
  const isHistory = finished(trip);
  return {
    country: displayCountry, city: displayCity,
    dateStart: formatBoardingPassDate(trip.startDate).monthDay.replace('/', '.'),
    dateEnd: formatBoardingPassDate(trip.endDate).monthDay.replace('/', '.'),
    days: dayCountOf(trip.startDate, trip.endDate),
    title: trip.title.trim() || tr('ticket.defaultTitle', { place: displayCity || displayCountry }),
    avatars, more: trip.members.length - avatars.length, organizer,
    isOrganizer: ticketMember(trip, memberId)?.role === 'organizer', isHistory, done: isHistory,
  };
}

function newestReturn(a: Trip, b: Trip) {
  return b.endDate.localeCompare(a.endDate);
}

export function ticketOrder(trips: Trip[], memberId: string) {
  return trips.filter(t => !finished(t) && ticketMember(t, memberId))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title, getLocale()));
}

export function pickTripAfterHistory(trips: Trip[], returnTripId: string | undefined, memberId: string) {
  const available = ticketOrder(trips, memberId);
  return available.find(t => t.id === returnTripId) ?? available[0];
}

export function pickTripAfterRemoval(
  trips: Trip[], removedId: string, memberId: string, currentId: string | null, historyOpen: boolean,
) {
  const remaining = trips.filter(t => t.id !== removedId);
  if (historyOpen && remaining.some(t => t.id === currentId && ticketMember(t, memberId))) return currentId;
  return pickTripAfterHistory(remaining, currentId ?? undefined, memberId)?.id ?? null;
}

export function historyOrder(trips: Trip[], memberId: string) {
  return trips.filter(t => finished(t) && ticketMember(t, memberId)).sort(newestReturn);
}

// A stack can open on another trip by default, or fall back after a removal.
// Only a ticket explicitly brought forward by the user can change the desk.
export function outsideTapAction({ deskId, frontId, browsedId, editing }: {
  deskId: string | null; frontId?: string; browsedId?: string; editing: boolean;
}) {
  if (editing) return 'none';
  return frontId && frontId === browsedId && frontId !== deskId ? 'enter' : 'close';
}

// The front ticket needs live data for its tools. Browsing never replaces the desk ID.
export function pickDeskTrip(
  trips: Trip[], memberId: string, deskId: string | null, stack?: { history: boolean; frontId?: string },
) {
  if (stack) {
    const list = (stack.history ? historyOrder : ticketOrder)(trips, memberId);
    if (list.length) return list.find(t => t.id === (stack.frontId ?? deskId)) ?? list[0];
  }
  return trips.find(t => t.id === deskId && ticketMember(t, memberId))
    ?? (deskId === null ? undefined : ticketOrder(trips, memberId)[0]);
}

export function canEditTicketMeta(trip: Trip, role: UserRole) {
  return role === 'organizer' && editable(trip) && !isHistoryTrip(trip);
}

export function canDeleteFromTicket(_trip: Trip, role: UserRole) {
  // Organizers can also retry a partially completed deletion.
  return canDeleteTrip(role);
}

export function canAddCompanion(trip: Trip) {
  return editable(trip) && !isHistoryTrip(trip);
}

export function canRemoveFromTicket(actor: Pick<Member, 'id'>, trip: Trip, target: Pick<Member, 'id'>) {
  if (finished(trip)) return false;
  return actor.id === target.id ? canLeaveTrip(actor, trip) : canRemoveMember(actor, trip, target);
}

export function organizerRemovedMembers(trip: Pick<Trip, 'departed'>): Trip['departed'] {
  return trip.departed.filter(person => !!person.removedBy && person.removedBy !== person.id);
}

export function datesShrinkImpact(trip: Trip, newStart: string, newEnd: string) {
  const newDays = dayCountOf(newStart, newEnd);
  const shrinking = newDays < trip.daysCount;
  const moved = !shrinking ? 0 : shelfGroups({ ...trip, daysCount: newDays })
    .outOfRange.filter(entry => entry.originalDay <= trip.daysCount).length;
  const hiddenCosts = !shrinking ? 0 : (trip.costs ?? []).filter(
    cost => cost.day > newDays && cost.day <= trip.daysCount,
  ).length;
  return { newDays, moved, hiddenCosts };
}

export type ShrinkImpact = { moved: number; hiddenCosts: number };

export function shrinkImpactChanged(shown: ShrinkImpact, now: ShrinkImpact): boolean {
  return (now.moved > 0 || now.hiddenCosts > 0)
    && (now.moved !== shown.moved || now.hiddenCosts !== shown.hiddenCosts);
}

export function shortenDatesReady({ isRealMode, tripId, syncedItemsId, costsSyncedId, pollSync }: {
  isRealMode: boolean;
  tripId: string;
  syncedItemsId: string;
  costsSyncedId: string;
  pollSync: Trip['pollSync'];
}): boolean {
  return !isRealMode || (syncedItemsId === tripId && costsSyncedId === tripId && pollSync === 'synced');
}

export function resolveSavedTripTitle(
  title: string,
  destination: Pick<Destination, 'country' | 'city'>,
  translate: Translator = tr,
): string {
  const city = destination.city.trim();
  return title.replace(/\s+/g, ' ').trim()
    || translate('ticket.defaultTitle', { place: city ? cityLabel(city) : countryLabel(destination.country) });
}

export type PastCompanion = Pick<Member, 'id' | 'name' | 'avatarBg'> & {
  key: string; viaTripId: string; tripLabels: string[];
};

export function pastCompanions(allTrips: Trip[], current: Pick<Trip, 'id' | 'members' | 'departed'>, me: Member): PastCompanion[] {
  const myKey = companionKey(me);
  const excluded = new Set([me, ...current.members, ...current.departed].map(companionKey));
  const shared = allTrips.filter(t => !t.deleting && t.id !== current.id && t.members.some(m => companionKey(m) === myKey));
  const people = new Map<string, { person: PastCompanion; places: Set<string> }>();
  for (const trip of shared.sort(newestReturn)) {
    const raw = splitDestination(trip.destination);
    const placeKey = raw.city || raw.country;
    const { city, country } = getTicketCountryMeta(trip.destination);
    const label = city ? cityLabel(city) : countryLabel(country);
    for (const member of trip.members) {
      const key = companionKey(member);
      if (excluded.has(key)) continue;
      const entry = people.get(key);
      if (!entry) {
        people.set(key, {
          person: {
            key, id: member.id, viaTripId: trip.id, name: member.name, avatarBg: member.avatarBg, tripLabels: [label],
          },
          places: new Set([placeKey]),
        });
      } else if (entry.person.tripLabels.length < 2 && !entry.places.has(placeKey)) {
        entry.places.add(placeKey);
        entry.person.tripLabels.push(label);
      }
    }
  }
  return [...people.values()].map(entry => entry.person);
}
