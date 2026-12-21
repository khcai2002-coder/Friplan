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

export function normalizeCategory(category: string): StickerKey {
  if (category === '咖啡馆') return 'food';
  if (category === '活动') return 'show';
  return stickerCategories.find(option => option.category === category)?.key ?? 'other';
}
