import test from 'node:test';
import assert from 'node:assert/strict';
import type { ItineraryItem, StandaloneCost } from '../types/trip';
import { formatReceiptAmount } from './money.ts';
import { buildAdoptedItem, presentPoll } from './polls.ts';
import { canEditStop, getReceiptGroups, getReceiptPage, resolveSwipe } from './tripRules.ts';

const adder = { id: 'a', name: '小林', avatarBg: '', mockEmail: '', role: 'friend' as const };
const friend = { ...adder, id: 'b' };
const organizer = { ...adder, id: 'c', role: 'organizer' as const };
const trip = { status: 'active' as const, isHistory: false, members: [adder, friend, organizer], departed: [], polls: [] };
const stop: ItineraryItem = {
  id: 'tram', day: 1, time: '09:00', title: '28路电车', costName: '车票', currency: 'eur', costAmount: 3,
  location: '', description: '', lat: 0, lng: 0, category: '交通', createdBy: adder.name, addedBy: adder.id,
};
const items = [stop, { ...stop, id: 'cancelled', cancelled: true }];
const costs: StandaloneCost[] = [
  { id: 'food', day: 1, name: '餐厅', amountMinor: 12000, currency: 'EUR', addedBy: adder.id },
  { id: 'flight', day: 0, name: '往返机票', amountMinor: 185000, currency: 'MYR', addedBy: adder.id },
  { id: 'museum', day: 2, name: '门票', amountMinor: 1500, currency: 'EUR', addedBy: friend.id },
  { id: 'later', day: 4, name: '酒店', amountMinor: 500, currency: 'MYR', addedBy: organizer.id },
];

test('all receipt groups keep pre-trip, omit empty days and combine stop and standalone amounts by currency', () => {
  const { groups, pageTotals } = getReceiptGroups(items, 'all', 3, costs);
  assert.deepEqual(groups.map(g => g.day), [0, 1, 2]);
  assert.deepEqual(groups.map(g => g.rows.map(r => r.name)), [['往返机票'], ['车票', '餐厅'], ['门票']]);
  assert.deepEqual(getReceiptGroups([], 'all', 3).groups, [{ day: 0, rows: [], totals: [] }]);
  assert.deepEqual(groups[1].totals, [{ currency: 'EUR', amountMinor: 12300 }]);
  assert.deepEqual(pageTotals, [{ currency: 'MYR', amountMinor: 185000 }, { currency: 'EUR', amountMinor: 13800 }]);
  assert.deepEqual(groups.flatMap(g => g.rows), getReceiptPage(items, 'all', 3, costs).rows);
});

test('single-day receipts include just that group, including pre-trip and empty pages', () => {
  for (const day of [0, 1, 3]) {
    const page = getReceiptPage(items, day, 3, costs);
    assert.deepEqual(getReceiptGroups(items, day, 3, costs), {
      groups: [{ day, ...page }], pageTotals: page.totals,
    });
  }
});

test('receipt amounts put the currency after grouped digits and keep fractional precision', () => {
  assert.equal(formatReceiptAmount(1850, 'JPY'), '1,850 JPY');
  assert.equal(formatReceiptAmount(185000, 'MYR'), '1,850 MYR');
  assert.equal(formatReceiptAmount(185010, ' myr '), '1,850.10 MYR');
  assert.equal(formatReceiptAmount(5, 'MYR'), '0.05 MYR');
});

test('stop editing belongs to the adder, then the organizer after departure, only on editable trips', () => {
  assert.ok(canEditStop(trip, stop, adder.id));
  assert.ok(!canEditStop(trip, stop, friend.id));
  assert.ok(!canEditStop(trip, stop, organizer.id));
  const left = { ...trip, members: [friend, organizer], departed: [adder] };
  assert.ok(canEditStop(left, stop, organizer.id));
  assert.ok(!canEditStop(left, stop, friend.id));
  assert.ok(!canEditStop(left, stop, adder.id));
  for (const patch of [{ isHistory: true }, { status: 'locked' as const }, { deleting: true }]) {
    assert.ok(!canEditStop({ ...trip, ...patch }, stop, adder.id));
    assert.ok(!canEditStop({ ...left, ...patch }, stop, organizer.id));
  }
});

test('adopted stops use the poll proposer even if the stop lists a different adder', () => {
  const poll = presentPoll({
    ...stop, proposerId: friend.id, proposerName: friend.name, createdAt: 1, memberCount: 1,
    comments: [], votes: { b: { choice: 'yes', votedAt: 1 } },
  }, 2);
  const adopted = { ...buildAdoptedItem(poll), addedBy: adder.id };
  const votingTrip = { ...trip, polls: [poll] };
  assert.ok(canEditStop(votingTrip, adopted, friend.id));
  assert.ok(!canEditStop(votingTrip, adopted, adder.id));
  assert.ok(!canEditStop(trip, adopted, adder.id));
  assert.ok(!canEditStop({ ...votingTrip, isHistory: true }, adopted, friend.id));
});

test('receipt swipes require at least 50 horizontal pixels and reject vertical scrolling', () => {
  assert.equal(resolveSwipe(-50, 0), 1);
  assert.equal(resolveSwipe(50, -10), -1);
  assert.equal(resolveSwipe(49, 0), 0);
  assert.equal(resolveSwipe(-49, 0), 0);
  assert.equal(resolveSwipe(-80, 80), 0);
  assert.equal(resolveSwipe(55, -90), 0);
});
