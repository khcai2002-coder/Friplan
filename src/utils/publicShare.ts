import type { Trip } from '../types/trip';
import { aggregateBudgetByCurrency, sortItineraryItems } from './tripRules.ts';

export function buildPublicShare(trip: Trip) {
  const items = sortItineraryItems(trip.items);
  return {
    title: trip.title,
    destination: trip.destination,
    startDate: trip.startDate,
    endDate: trip.endDate,
    daysCount: trip.daysCount,
    items: items.map(({ day, time, title, location, category, costAmount, currency }) => ({
      day, time, title, location, category, costAmount, currency,
    })),
    budgetSummary: aggregateBudgetByCurrency(items).map(({ currency, total }) => ({
      currency, total,
    })),
  };
}

export type PublicShare = ReturnType<typeof buildPublicShare>;
