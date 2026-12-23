import { addDoc, collection, deleteField, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import type { ItineraryItem, Trip } from '../types/trip';
import { buildRestoredItemFields, type RestoreEdits, type StopEntry } from '../utils/shelf';
import { createOnce } from './shelfWrite';
import { db } from './db';
import { dayMoveFields, itemDocToItem, itemFields, itemToDocData, type StopInput } from './itemData';

const items = (tripId: string) => collection(db(), 'trips', tripId, 'items');

export function subscribeItems(tripId: string, receive: (items: ItineraryItem[], synced: boolean) => void, fail: (code: string) => void) {
  return onSnapshot(items(tripId), { includeMetadataChanges: true }, snapshot => {
    receive(snapshot.docs.map(itemDocToItem), !snapshot.metadata.fromCache && !snapshot.metadata.hasPendingWrites);
  }, error => fail(error.code));
}

export async function saveItem(tripId: string, item: StopInput, uid: string, previousDay?: number) {
  if (item.id) {
    // Preserve attribution, check-ins and primary changes made while the form was open.
    const fields = itemFields(item, previousDay);
    await updateDoc(doc(items(tripId), item.id), {
      ...fields, pendingNote: fields.pendingNote ?? deleteField(),
    });
  } else {
    await addDoc(items(tripId), { ...itemToDocData(item, uid), createdAt: serverTimestamp() });
  }
}

export const shelveItem = (tripId: string, id: string) => updateDoc(doc(items(tripId), id), { shelved: true });

export function restoreItem(trip: Trip, entry: StopEntry, edits: RestoreEdits, uid: string) {
  if (entry.item.fromPollId) throw new Error('Expected ordinary stop');
  const item = buildRestoredItemFields(entry, edits, uid, trip.daysCount);
  const { day, time, title, description, costName, costAmount, currency, category, pending, pendingNote } = itemFields(item);
  return updateDoc(doc(items(trip.id), item.id), {
    ...dayMoveFields(day, entry.item.day), time, title, description, costName, costAmount, currency,
    category, pending, pendingNote: pendingNote ?? deleteField(), addedBy: uid, shelved: false,
  });
}

export function restorePollStop(trip: Trip, entry: StopEntry, edits: RestoreEdits, uid: string) {
  if (!entry.item.fromPollId) throw new Error('Expected adopted stop');
  const item = buildRestoredItemFields(entry, edits, uid, trip.daysCount);
  return createOnce(doc(items(trip.id), item.id), { ...itemToDocData(item, uid), createdAt: serverTimestamp() });
}

export function setDayPrimary(tripId: string, changes: { id: string; isDayPrimary: boolean }[]) {
  const stops = items(tripId);
  const batch = writeBatch(stops.firestore);
  for (const { id, isDayPrimary } of changes) {
    batch.update(doc(stops, id), { isDayPrimary });
  }
  return batch.commit();
}

export const setCompleted = (tripId: string, id: string, completed: boolean) =>
  updateDoc(doc(items(tripId), id), { completed });
