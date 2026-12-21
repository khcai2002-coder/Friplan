import test from 'node:test';
import assert from 'node:assert/strict';
import { bottomCards, clampPlannerDay, cornerTransform, deskSelection, pickInitialTripId, shouldShowEmptyDesk } from './desk.ts';

test('planner starts at day one from the overview and never flips past either end', () => {
  assert.equal(clampPlannerDay('all', 4), 1);
  assert.equal(clampPlannerDay(0, 4), 1);
  assert.equal(clampPlannerDay(3, 4), 3);
  assert.equal(clampPlannerDay(5, 4), 4);
  assert.equal(clampPlannerDay(2, 1), 1);
});

test('desk entry honors a remembered membership and ignores a stale trip ID', () => {
  const trips = [{ id: 'first', status: 'active' }, { id: 'second', status: 'active' }] as const;
  const activity = new Map([['first', 10], ['second', 20], ['removed', 30]]);
  assert.equal(pickInitialTripId(trips, 'first', activity), 'first');
  assert.equal(pickInitialTripId(trips, 'removed', activity), 'second');
  assert.equal(pickInitialTripId([...trips].reverse(), null, activity), 'second');
  assert.equal(pickInitialTripId([], 'first', activity), '');
});

test('missing timestamps favor active trips and break ties independently of listener order', () => {
  const trips = [
    { id: 'a', status: 'locked' }, { id: 'z', status: 'active' }, { id: 'b', status: 'active' },
  ] as const;
  assert.equal(pickInitialTripId(trips, null, new Map()), 'b');
  assert.equal(pickInitialTripId([...trips].reverse(), null, new Map()), 'b');
  assert.equal(pickInitialTripId([trips[0]], null, new Map()), 'a');
});

test('the blank ticket waits for membership reads and a pending join or creation', () => {
  assert.equal(shouldShowEmptyDesk(false, 0, ''), false);
  assert.equal(shouldShowEmptyDesk(true, 0, 'invited'), false);
  assert.equal(shouldShowEmptyDesk(true, 1, ''), false);
  assert.equal(shouldShowEmptyDesk(true, 0, ''), true);
});

test('receipt peeks from bottom left and planner from bottom right', () => {
  assert.equal(bottomCards.receipt.position, 'left-0 bottom-3 rotate-2');
  assert.match(bottomCards.receipt.paper, /\bright-0\b/);
  assert.equal(bottomCards.planner.position, 'right-0 bottom-3 -rotate-3');
  assert.match(bottomCards.planner.paper, /\bleft-0\b/);
});

test('the shared selection includes empty days and stops beyond the trip dates', () => {
  assert.deepEqual(deskSelection(3, [], 'all'), { availableDays: [1, 2, 3], day: 'all' });
  assert.deepEqual(deskSelection(1, [{ day: 3 }], 3), { availableDays: [1, 2, 3], day: 3 });
  assert.equal(deskSelection(3, [], 2).day, 2);
});

test('removing the last stop outside the trip resets a stale selection to all days', () => {
  assert.deepEqual(deskSelection(1, [], 3), { availableDays: [1], day: 'all' });
});

test('the panel scales back to each visible card, including the header offset', () => {
  const panel = { left: 20, top: 70, width: 320, height: 500 };
  for (const [left, x] of [[0, -150], [300, 150]]) {
    for (const [top, y] of [[60, -220], [560, 280]]) {
      assert.equal(cornerTransform({ left, top, width: 60, height: 80 }, panel),
        `translate(${x}px, ${y}px) scale(0.1875, 0.16)`);
    }
  }
});
