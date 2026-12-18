import test from 'node:test';
import assert from 'node:assert/strict';
import { countOnline } from './presence.ts';

test('counts each recent member including the 120 second boundary', () => {
  const now = 200_000;
  assert.equal(countOnline([], now), 0);
  assert.equal(countOnline([now, now, now - 120_000, now - 120_001, NaN], now), 3);
});

test('allows server timestamps up to five minutes ahead of the device clock', () => {
  const now = 200_000;
  assert.equal(countOnline([now + 1, now + 300_000], now), 2);
  assert.equal(countOnline([now + 300_001], now), 0);
});

test('members expire without another snapshot', () => {
  const times = [100_000, 160_000];
  assert.equal(countOnline(times, 200_000), 2);
  assert.equal(countOnline(times, 220_001), 1);
  assert.equal(countOnline(times, 280_001), 0);
});
