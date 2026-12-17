import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTripDates } from './tripDates.ts';

test('counts both travel dates across month and leap-year boundaries', () => {
  for (const [start, end, days] of [
    ['2026-03-01', '2026-03-05', 5],
    ['2026-03-01', '2026-03-01', 1],
    ['2026-02-27', '2026-03-02', 4],
    ['2028-02-27', '2028-03-01', 4],
    ['2026-01-01', '2026-03-01', 60],
  ] as const) {
    assert.deepEqual(validateTripDates(start, end), { ok: true, days });
  }
});

test('rejects reversed dates, 61 days, and invalid calendar input', () => {
  for (const [start, end] of [
    ['2026-03-05', '2026-03-01'],
    ['2026-01-01', '2026-03-02'],
    ['2026-02-30', '2026-03-05'],
    ['2026-02-01', '2026-02-29'],
    ['2026-2-01', '2026-02-02'],
    ['2026-02-01', ''],
  ]) {
    const result = validateTripDates(start, end);
    assert.equal(result.ok, false);
    assert.match(result.error, /[\u4e00-\u9fff]/);
  }
});
