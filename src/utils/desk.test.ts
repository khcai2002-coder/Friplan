import test from 'node:test';
import assert from 'node:assert/strict';
import { bottomCards, cornerTransform, deskSelection } from './desk.ts';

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
