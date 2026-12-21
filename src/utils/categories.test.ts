import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeCategory } from './categories.ts';

test('stored categories select the matching sticker', () => {
  const expected = {
    机场: 'airport', 住宿: 'hotel', 交通: 'transit', 餐饮: 'food', 演出: 'show',
    景点: 'sight', 购物: 'shopping', 博物馆: 'museum', 其他: 'other',
    咖啡馆: 'food', 活动: 'other', 体验: 'other', 未知: 'other',
  };
  for (const [category, key] of Object.entries(expected)) {
    assert.equal(normalizeCategory(category), key, category);
  }
});
