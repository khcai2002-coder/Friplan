import type { QueryDocumentSnapshot } from 'firebase/firestore';
import type { ItineraryItem } from '../types/trip';

export type StopInput = Omit<ItineraryItem, 'id' | 'createdBy'> & { id?: string };

export function itemDocToItem(snapshot: Pick<QueryDocumentSnapshot, 'id' | 'data'>): ItineraryItem {
  const {
    day = 1, time = '', title = '', location = '', description = '', costName = '', costAmount = 0,
    currency = 'EUR', lat = 0, lng = 0, category = '其他', completed = false,
    pending = false, pendingNote, addedBy = '', isDayPrimary = false, createdAt, shelved, restoredFrom,
  } = snapshot.data({ serverTimestamps: 'estimate' });
  return {
    id: snapshot.id, day, time, title, location, description, costName, costAmount, currency,
    ...(shelved !== undefined && { shelved }),
    ...(restoredFrom !== undefined && { restoredFrom }),
    ...(createdAt && { createdAt: createdAt.toMillis() }),
    ...(pending && pendingNote ? { pendingNote } : {}),
    lat, lng, category, completed, isDayPrimary, confirmed: !pending, addedBy, createdBy: '',
  };
}

// A star belongs to its day. Same-day edits must leave concurrent pin changes alone.
export function dayMoveFields(day: number, previousDay = day) {
  return day === previousDay ? { day } : { day, isDayPrimary: false };
}

export function itemFields(item: StopInput, previousDay?: number) {
  const { day, time, title, location, description, costName = '', costAmount, currency, lat, lng, category } = item;
  return {
    ...dayMoveFields(day, previousDay), time, title, location, description, costName, costAmount, currency, lat, lng, category,
    pending: item.confirmed === false,
    ...(item.confirmed === false && item.pendingNote ? { pendingNote: item.pendingNote.slice(0, 120) } : {}),
  };
}

export function itemToDocData(item: StopInput, addedBy: string) {
  return {
    ...itemFields(item), completed: item.completed ?? false, isDayPrimary: item.isDayPrimary ?? false, addedBy,
    ...(item.shelved !== undefined && { shelved: item.shelved }),
    ...(item.restoredFrom !== undefined && { restoredFrom: item.restoredFrom }),
  };
}
