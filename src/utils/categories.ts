import type { ItineraryCategory } from '../types/trip';

export const stickerCategories = [
  { key: 'airport', category: '机场' },
  { key: 'hotel', category: '住宿' },
  { key: 'transit', category: '交通' },
  { key: 'food', category: '餐饮' },
  { key: 'show', category: '演出' },
  { key: 'sight', category: '景点' },
  { key: 'shopping', category: '购物' },
  { key: 'museum', category: '博物馆' },
  { key: 'other', category: '其他' },
] as const satisfies readonly { key: string; category: ItineraryCategory }[];

export type StickerKey = typeof stickerCategories[number]['key'];

export function stepCategory(key: StickerKey, direction: -1 | 1) {
  const index = stickerCategories.findIndex(option => option.key === key);
  const count = stickerCategories.length;
  return stickerCategories[(index + direction + count) % count];
}

export function swipeDirection(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}

export function normalizeCategory(category: string): StickerKey {
  if (category === '咖啡馆') return 'food';
  if (category === '活动') return 'show';
  return stickerCategories.find(option => option.category === category)?.key ?? 'other';
}
