import { addDoc, collection, deleteDoc, deleteField, doc, onSnapshot, serverTimestamp, updateDoc, writeBatch } from 'firebase/firestore';
import type { ItineraryItem } from '../types/trip';
import { db } from './db';
import { itemDocToItem, itemFields, itemToDocData, type StopInput } from './itemData';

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

export const deleteItem = (tripId: string, id: string) => deleteDoc(doc(items(tripId), id));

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
