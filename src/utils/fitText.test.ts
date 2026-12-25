import assert from 'node:assert/strict';
import test from 'node:test';
import { pickFitSize } from './fitText.ts';

test('fits at base size without shrinking or wrapping (e.g. zh-CN 2-char labels)', () => {
  assert.deepEqual(pickFitSize(28, 47.7, 14, 10, 0.5), {
    fontSize: 14,
    shrunk: false,
    needsWrap: false,
  });
  assert.deepEqual(pickFitSize(45.7, 47.7, 14, 10, 0.5), {
    fontSize: 14,
    shrunk: false,
    needsWrap: false,
  });
  // Exact boundary fits at base
  assert.deepEqual(pickFitSize(47.7, 47.7, 14, 10, 0.5), {
    fontSize: 14,
    shrunk: false,
    needsWrap: false,
  });
});

test('shrinks by steps to the largest size that fits on one line', () => {
  // Shopping (63px at 14px) in 360px column inner width (47.7px): 63 * 10.5/14 = 47.25 <= 47.7
  assert.deepEqual(pickFitSize(63, 47.7, 14, 10, 0.5), {
    fontSize: 10.5,
    shrunk: true,
    needsWrap: false,
  });
  // Museum (55.6px at 14px) in 47.7px: 55.6 * 12/14 = 47.657 <= 47.7
  assert.deepEqual(pickFitSize(55.6, 47.7, 14, 10, 0.5), {
    fontSize: 12,
    shrunk: true,
    needsWrap: false,
  });
  // Exact fit right at min does not wrap: 70 * 10/14 = 50
  assert.deepEqual(pickFitSize(70, 50, 14, 10, 0.5), {
    fontSize: 10,
    shrunk: true,
    needsWrap: false,
  });
  // Larger root font size (20px -> text-sm is 17.5px): 3-char CJK (52.5px) in 44.7px -> 14.5px (43.5 <= 44.7)
  assert.deepEqual(pickFitSize(52.5, 44.7, 17.5, 10, 0.5), {
    fontSize: 14.5,
    shrunk: true,
    needsWrap: false,
  });
  // Non-multiple min clamp: 50 * 10.3/14 = 36.786 <= 37 while 50 * 10.5/14 = 37.5 > 37
  assert.deepEqual(pickFitSize(50, 37, 14, 10.3, 0.5), {
    fontSize: 10.3,
    shrunk: true,
    needsWrap: false,
  });
});

test('hits min and reports needsWrap when text still overflows at min', () => {
  // Shopping (63px at 14px) in 320px column inner width (41px): 63 * 10/14 = 45 > 41
  assert.deepEqual(pickFitSize(63, 41, 14, 10, 0.5), {
    fontSize: 10,
    shrunk: true,
    needsWrap: true,
  });
  // Malay "Lapangan terbang" (~112px at 14px) in 47.7px: 112 * 10/14 = 80 > 47.7
  assert.deepEqual(pickFitSize(112, 47.7, 14, 10, 0.5), {
    fontSize: 10,
    shrunk: true,
    needsWrap: true,
  });
  // When min >= base, cannot shrink but still reports needsWrap
  assert.deepEqual(pickFitSize(60, 40, 10, 12, 0.5), {
    fontSize: 10,
    shrunk: false,
    needsWrap: true,
  });
});

test('handles zero, negative, NaN and infinite inputs safely', () => {
  for (const [textWidth, boxWidth] of [
    [0, 47.7],
    [63, 0],
    [-10, 47.7],
    [63, -5],
    [Number.NaN, 47.7],
    [63, Number.NaN],
    [Number.POSITIVE_INFINITY, 47.7],
    [63, Number.POSITIVE_INFINITY],
  ] as const) {
    assert.deepEqual(pickFitSize(textWidth, boxWidth, 14, 10, 0.5), {
      fontSize: 14,
      shrunk: false,
      needsWrap: false,
    });
  }
  assert.deepEqual(pickFitSize(63, 47.7, Number.NaN, 10, 0.5), {
    fontSize: 10,
    shrunk: false,
    needsWrap: false,
  });
  assert.deepEqual(pickFitSize(63, 47.7, 0, 10, 0.5), {
    fontSize: 10,
    shrunk: false,
    needsWrap: false,
  });
  // Invalid step falls back to default 0.5 rather than looping
  assert.deepEqual(pickFitSize(63, 47.7, 14, 10, 0), {
    fontSize: 10.5,
    shrunk: true,
    needsWrap: false,
  });
  assert.deepEqual(pickFitSize(63, 47.7, 14, 10, -1), {
    fontSize: 10.5,
    shrunk: true,
    needsWrap: false,
  });
});
