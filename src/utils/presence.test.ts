import test from 'node:test';
import assert from 'node:assert/strict';
import { countOnline } from './presence.ts';

test('counts each recent member including the 120 second boundary', () => {
  const now = 200_000;
  assert.equal(countOnline([], now), 0);
  assert.equal(countOnline([now, now, now - 120_000, now - 120_001, NaN, now + 1], now), 3);
});

test('members expire without another snapshot', () => {
  const times = [100_000, 160_000];
  assert.equal(countOnline(times, 200_000), 2);
  assert.equal(countOnline(times, 220_001), 1);
  assert.equal(countOnline(times, 280_001), 0);
});
