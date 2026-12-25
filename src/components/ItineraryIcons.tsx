import { categoryLabel, normalizeCategory, type StickerKey } from '../utils/categories';
import airport from '../assets/stickers/airport.png';
import hotel from '../assets/stickers/hotel.png';
import transit from '../assets/stickers/transit.png';
import food from '../assets/stickers/food.png';
import show from '../assets/stickers/show.png';
import sight from '../assets/stickers/sight.png';
import shopping from '../assets/stickers/shopping.png';
import museum from '../assets/stickers/museum.png';
import other from '../assets/stickers/other.png';

const stickers: Record<StickerKey, string> = {
  airport, hotel, transit, food, show, sight, shopping, museum, other,
};

export function CategorySticker({ category, className = 'size-9' }: {
  category: string;
  className?: string;
}) {
  return (
    <img src={stickers[normalizeCategory(category)]} alt={categoryLabel(category)}
      loading="lazy" decoding="async" draggable={false}
      className={`object-contain shrink-0 ${className}`} />
  );
}
