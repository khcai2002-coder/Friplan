import { addDoc, collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import type { MemoItem } from '../types/trip';
import { db } from './db';
import { doneToDocData, memoToDocData, privateMemoToDocData, type MemoInput, type PrivateMemoInput } from './memoData';
import { listenForMemos } from './memoSync';

const memos = (tripId: string) => collection(db(), 'trips', tripId, 'memos');
const privateMemos = (tripId: string, uid: string) => collection(db(), 'trips', tripId, 'privateMemos', uid, 'items');

export function subscribeMemos(tripId: string, uid: string, receive: (rows: MemoItem[]) => void, fail: (code: string) => void) {
  return listenForMemos((path, next, error) =>
    onSnapshot(collection(db(), 'trips', tripId, ...path), snapshot => next(snapshot.docs), err => error(err.code)),
  uid, receive, fail);
}

export async function createMemo(tripId: string, input: MemoInput, uid: string) {
  const ref = await addDoc(memos(tripId), { ...memoToDocData(input, uid), createdAt: serverTimestamp() });
  return ref.id;
}

export function editMemoText(tripId: string, memoId: string, text: string) {
  return updateDoc(doc(memos(tripId), memoId), { text });
}

export function deleteMemo(tripId: string, memoId: string) {
  return deleteDoc(doc(memos(tripId), memoId));
}

export function setMemoDone(tripId: string, memoId: string, uid: string, done: boolean) {
  const ref = doc(memos(tripId), memoId, 'done', uid);
  return done ? setDoc(ref, doneToDocData(serverTimestamp())) : deleteDoc(ref);
}

export async function createPrivateMemo(tripId: string, input: PrivateMemoInput, uid: string) {
  const ref = await addDoc(privateMemos(tripId, uid), { ...privateMemoToDocData(input), createdAt: serverTimestamp() });
  return ref.id;
}

export function setPrivateMemoCompleted(tripId: string, memoId: string, uid: string, completed: boolean) {
  return updateDoc(doc(privateMemos(tripId, uid), memoId), { completed });
}

export function deletePrivateMemo(tripId: string, memoId: string, uid: string) {
  return deleteDoc(doc(privateMemos(tripId, uid), memoId));
}
