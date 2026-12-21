import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeCategory, stepCategory, swipeDirection, type StickerKey } from './categories.ts';

test('sticker navigation wraps in both directions', () => {
  const keys: StickerKey[] = ['airport', 'hotel', 'transit', 'food', 'show', 'sight', 'shopping', 'museum', 'other'];
  keys.forEach((key, i) => {
    const next = keys[(i + 1) % keys.length];
    assert.equal(stepCategory(key, 1).key, next);
    assert.equal(stepCategory(next, -1).key, key);
  });
});

test('swipes require at least 40 horizontal pixels and horizontal dominance', () => {
  assert.equal(swipeDirection(-40, 10), 1);
  assert.equal(swipeDirection(40, -10), -1);
  assert.equal(swipeDirection(-39, 0), 0);
  assert.equal(swipeDirection(50, -50), 0);
  assert.equal(swipeDirection(-60, 90), 0);
});

test('stored categories select the matching sticker', () => {
  const expected = {
    机场: 'airport', 住宿: 'hotel', 交通: 'transit', 餐饮: 'food', 演出: 'show',
    景点: 'sight', 购物: 'shopping', 博物馆: 'museum', 其他: 'other',
    咖啡馆: 'food', 活动: 'show', 体验: 'other', 未知: 'other',
  };
  for (const [category, key] of Object.entries(expected)) {
    assert.equal(normalizeCategory(category), key, category);
  }
});
