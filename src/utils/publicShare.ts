import type { Trip } from '../types/trip';
import { routeStops } from './tripRules.ts';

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
