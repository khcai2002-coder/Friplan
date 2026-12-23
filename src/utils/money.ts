import { isShelved } from './shelf.ts';

/** Parse the original digits before converting to a number. Blank means free. */
export function parseCents(value: string | number): number | null {
  const text = String(value).trim();
  if (!text) return 0;
  if (!/^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(text)) return null;
  const [whole, fraction = ''] = text.split('.');
  const cents = Number(whole + fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}

export function groupCosts<T extends { costAmount: number; day?: number; cancelled?: boolean; shelved?: boolean }, K extends string>(
  items: T[],
  keyFor: (item: T) => K,
  daysCount?: number
) {
  const groups = new Map<K, { cents: number; items: T[] }>();
  for (const item of items) {
    if (isShelved({ daysCount }, item)) continue;
    const cents = parseCents(item.costAmount);
    const key = keyFor(item);
    if (!key || !cents) continue;
    const group = groups.get(key) ?? { cents: 0, items: [] };
    group.cents += cents;
    group.items.push(item);
    groups.set(key, group);
  }
  return groups;
}

export function splitPerPerson(amount: number, memberCount: number): number {
  const cents = parseCents(amount) ?? 0;
  const members = Math.max(1, memberCount);
  return Math.round(cents / members) / 100;
}
