import type { Trip, UserRole } from '../types/trip';
import { routeStops } from './tripRules.ts';

export function canShareItinerary(trip: Pick<Trip, 'isHistory' | 'deleting'>, role: UserRole) {
  return !trip.deleting && (!trip.isHistory || role === 'organizer');
}

export function parseShareHash(hash: string) {
  return /^#\/share\/([A-Za-z0-9_-]+)$/.exec(hash)?.[1];
}

export function buildPublicShare(trip: Trip, items = trip.items) {
  return {
    title: trip.title,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    daysCount: trip.daysCount,
    items: routeStops(items, trip.daysCount).map(({ day, time, title, location, category }) => ({
      day, time, title, location, category,
    })),
  };
}

export type PublicShare = ReturnType<typeof buildPublicShare>;
