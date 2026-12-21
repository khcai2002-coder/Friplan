import test from 'node:test';
import assert from 'node:assert/strict';
import { adjacentPlannerDay, bottomCards, clampPlannerDay, cornerTransform, deskSelection, pickInitialTripId, plannerDayLabel, shouldShowEmptyDesk } from './desk.ts';

test('planner preserves All and clamps numeric selections to the available days', () => {
  assert.equal(clampPlannerDay('all', 4), 'all');
  assert.equal(clampPlannerDay(0, 4), 1);
  assert.equal(clampPlannerDay(3, 4), 3);
  assert.equal(clampPlannerDay(5, 4), 4);
  assert.equal(clampPlannerDay(2, 1), 1);
});

test('notebook arrows and swipes enter Day 1 from All and stop at either end', () => {
  assert.equal(adjacentPlannerDay('all', 1, -1), null);
  assert.equal(adjacentPlannerDay('all', 1, 1), 1);
  assert.equal(adjacentPlannerDay(1, 1, -1), 'all');
  assert.equal(adjacentPlannerDay(1, 1, 1), null);
  assert.equal(adjacentPlannerDay(1, 3, -1), 'all');
  assert.equal(adjacentPlannerDay(1, 3, 1), 2);
  assert.equal(adjacentPlannerDay(3, 3, -1), 2);
  assert.equal(adjacentPlannerDay(3, 3, 1), null);
});

test('notebook headings carry the trip date across month and year boundaries', () => {
  assert.equal(plannerDayLabel('2026-12-31', 1), 'DAY 1 · 12月31日');
  assert.equal(plannerDayLabel('2026-12-31', 2), 'DAY 2 · 1月1日');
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

test('receipt and notebook stand inside opposite bottom corners on both layouts', () => {
  assert.match(bottomCards.receipt.position, /left-2 bottom-0 lg:left-6/);
  assert.match(bottomCards.receipt.paper, /\breceipt-paper\b/);
  assert.match(bottomCards.planner.position, /right-2 bottom-0 lg:right-6/);
  assert.match(bottomCards.planner.paper, /\bplanner-notebook\b/);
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
