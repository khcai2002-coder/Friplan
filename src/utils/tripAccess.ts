import type { Trip } from '../types/trip';

export type TripState = Pick<Trip, 'status' | 'isHistory' | 'deleting'>;
export type Roster = TripState & Pick<Trip, 'members' | 'departed'>;

export function editable(trip: Pick<Trip, 'status'> & Partial<TripState>) {
  return trip.status === 'active' && !trip.isHistory && !trip.deleting;
}

export function canManageAuthor(trip: Roster, author: string | undefined, uid: string) {
  const actor = trip.members.find(m => m.id === uid);
  if (!editable(trip) || !actor || !author) return false;
  return author === uid || (actor.role === 'organizer' && !trip.members.some(m => m.id === author)
    && trip.departed.some(m => m.id === author));
}
