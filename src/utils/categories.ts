import { tr } from '../i18n/translate.ts';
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

const pageSize = 6;
export const categoryPages = Array.from(
  { length: Math.ceil(stickerCategories.length / pageSize) },
  (_, index) => stickerCategories.slice(index * pageSize, (index + 1) * pageSize),
);

export function categoryPage(key: StickerKey) {
  return categoryPages.findIndex(page => page.some(option => option.key === key));
}

export function stepCategoryPage(page: number, direction: -1 | 1) {
  return (page + direction + categoryPages.length) % categoryPages.length;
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

const categoryLabelKeys = {
  airport: 'category.airport',
  hotel: 'category.hotel',
  transit: 'category.transit',
  food: 'category.food',
  show: 'category.show',
  sight: 'category.sight',
  shopping: 'category.shopping',
  museum: 'category.museum',
  other: 'category.other',
} as const;

export function categoryLabel(category: string): string {
  if (category === '咖啡馆') return tr('category.cafe');
  if (category === '活动') return tr('category.event');
  if (category === '体验') return tr('category.experience');
  const known = stickerCategories.find(option => option.category === category || option.key === category);
  return known ? tr(categoryLabelKeys[known.key]) : category;
}
