import assert from 'node:assert/strict';
import test from 'node:test';
import { categoryPage, categoryPages, normalizeCategory, stepCategoryPage, swipeDirection, type StickerKey } from './categories.ts';

test('six stickers fit on the first page and the remaining three keep their order', () => {
  const keys: StickerKey[][] = [
    ['airport', 'hotel', 'transit', 'food', 'show', 'sight'],
    ['shopping', 'museum', 'other'],
  ];
  assert.deepEqual(categoryPages.map(page => page.map(option => option.key)), keys);
  keys.forEach((page, i) => page.forEach(key => assert.equal(categoryPage(key), i)));
  assert.equal(categoryPage(normalizeCategory('体验')), 1);
});

test('category pages wrap in both directions', () => {
  assert.equal(stepCategoryPage(0, 1), 1);
  assert.equal(stepCategoryPage(1, 1), 0);
  assert.equal(stepCategoryPage(0, -1), 1);
  assert.equal(stepCategoryPage(1, -1), 0);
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
