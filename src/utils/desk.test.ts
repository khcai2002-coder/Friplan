import test from 'node:test';
import assert from 'node:assert/strict';
import { cornerTransform, deskSelection } from './desk.ts';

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
