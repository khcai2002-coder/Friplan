import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore';
import type { StandaloneCost } from '../types/trip';
import { costFields, costToDocData, deliverCostsSnapshot, type CostInput } from './costData';
import { db } from './db';

const costs = (tripId: string) => collection(db(), 'trips', tripId, 'costs');

export function subscribeCosts(
  tripId: string,
  receive: (rows: StandaloneCost[], serverConfirmed: boolean) => void,
  fail: (code: string) => void,
  pending?: () => void,
) {
  return onSnapshot(costs(tripId), { includeMetadataChanges: true }, snapshot => {
    deliverCostsSnapshot(snapshot, receive, pending);
  }, error => fail(error.code));
}

export async function addCost(tripId: string, input: CostInput, uid: string) {
  await addDoc(costs(tripId), costToDocData(input, uid, serverTimestamp()));
}

export const updateCost = (tripId: string, id: string, input: CostInput) =>
  updateDoc(doc(costs(tripId), id), costFields(input));

export const deleteCost = (tripId: string, id: string) => deleteDoc(doc(costs(tripId), id));
