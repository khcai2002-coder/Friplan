import type { StandaloneCost } from '../types/trip';

export type CostInput = Pick<StandaloneCost, 'name' | 'amountMinor' | 'currency' | 'day'>;

export type CostChange = { kind: 'add'; input: CostInput }
  | { kind: 'update'; id: string; input: CostInput }
  | { kind: 'delete'; id: string };

export function costFields({ name, amountMinor, currency, day }: CostInput) {
  return { name: name.trim(), amountMinor, currency, day };
}

export function costToDocData<T>(input: CostInput, uid: string, createdAt: T) {
  return { ...costFields(input), addedBy: uid, createdAt };
}

export function costDocToCost(snapshot: { id: string; data(): Record<string, any> }): StandaloneCost {
  const { name, amountMinor, currency, day, addedBy, createdAt } = snapshot.data();
  return { id: snapshot.id, name, amountMinor, currency, day, addedBy, createdAt: createdAt?.toMillis() };
}

export function costsServerConfirmed(metadata: { fromCache: boolean; hasPendingWrites: boolean }) {
  return !metadata.fromCache && !metadata.hasPendingWrites;
}
