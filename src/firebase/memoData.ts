import type { QueryDocumentSnapshot } from 'firebase/firestore';
import type { MemoItem, MemoOwners } from '../types/trip';

type Snapshot = Pick<QueryDocumentSnapshot, 'id' | 'data'>;
export type PrivateMemoInput = Pick<MemoItem, 'text' | 'reminderTime'>;
export type MemoInput = PrivateMemoInput & MemoOwners;

function fields({ text, reminderTime }: PrivateMemoInput) {
  if (typeof reminderTime !== 'string' || Array.from(reminderTime).length > 40) return { text };
  return { text, reminderTime };
}

export function memoToDocData(input: MemoInput, uid: string) {
  return { ...fields(input), ownerMode: input.ownerMode, ownerIds: input.ownerIds, createdBy: uid };
}

export function privateMemoToDocData(input: PrivateMemoInput) {
  return { ...fields(input), completed: false };
}

function read(snapshot: Snapshot) {
  const { text = '', reminderTime, createdAt, ...data } = snapshot.data({ serverTimestamps: 'estimate' });
  const memo = { id: snapshot.id, ...fields({ text, reminderTime }), createdAt: createdAt?.toMillis?.() ?? 0 };
  return { memo, data };
}

export function memoDocToMemo(snapshot: Snapshot): MemoItem {
  const { memo, data: { ownerMode, ownerIds, createdBy } } = read(snapshot);
  return { ...memo, scope: 'public', ownerMode, ownerIds, createdBy, doneBy: [] };
}

export function privateMemoDocToMemo(snapshot: Snapshot, uid: string): MemoItem {
  const { memo, data: { completed } } = read(snapshot);
  return { ...memo, scope: 'private', ownerId: uid, createdBy: uid, completed };
}

export function doneDocToUid(snapshot: Snapshot) {
  return snapshot.id;
}

export function doneToDocData<T>(doneAt: T) {
  return { doneAt };
}
