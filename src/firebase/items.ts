import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import type { ItineraryItem } from '../types/trip';
import { db } from './config';
import { itemDocToItem, itemFields, itemToDocData, type StopInput } from './itemData';

const items = (tripId: string) => collection(db(), 'trips', tripId, 'items');

export function subscribeItems(tripId: string, receive: (items: ItineraryItem[]) => void, fail: () => void) {
  return onSnapshot(items(tripId), snapshot => receive(snapshot.docs.map(itemDocToItem)), fail);
}

export async function saveItem(tripId: string, item: StopInput, uid: string) {
  if (item.id) {
    // Preserve attribution and any check-in made while the form was open.
    await updateDoc(doc(items(tripId), item.id), itemFields(item));
  } else {
    await addDoc(items(tripId), { ...itemToDocData(item, uid), createdAt: serverTimestamp() });
  }
}

export const deleteItem = (tripId: string, id: string) => deleteDoc(doc(items(tripId), id));

export const setCompleted = (tripId: string, id: string, completed: boolean) =>
  updateDoc(doc(items(tripId), id), { completed });
