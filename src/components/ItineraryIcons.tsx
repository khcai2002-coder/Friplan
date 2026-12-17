import React from 'react';
import {
  BedDouble,
  Camera,
  Coffee,
  Compass,
  MapPin,
  Plane,
  ShoppingBag,
  Ticket,
  TrainFront,
  Utensils,
} from 'lucide-react';
import type {
  ItineraryCategory,
  ItineraryIconKey,
} from '../types/trip';

export interface IconOption {
  key: ItineraryIconKey;
  label: string;
  defaultCategory: ItineraryCategory;
  Icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
}

export const ALL_ITINERARY_CATEGORIES: ItineraryCategory[] = [
  '机场',
  '住宿',
  '餐饮',
  '景点',
  '交通',
  '购物',
  '咖啡馆',
  '活动',
  '其他',
];

export const ITINERARY_ICON_OPTIONS: IconOption[] = [
  {
    key: 'plane',
    label: '机场',
    defaultCategory: '机场',
    Icon: Plane,
    colorClass: 'text-[#4C6D73] bg-[#E8F1F2] border-[#A5C6CC]',
  },
  {
    key: 'bed',
    label: '住宿',
    defaultCategory: '住宿',
    Icon: BedDouble,
    colorClass: 'text-[#8C6136] bg-[#F7EEDB] border-[#D8C4A4]',
  },
  {
    key: 'utensils',
    label: '餐饮',
    defaultCategory: '餐饮',
    Icon: Utensils,
    colorClass: 'text-[#B85E47] bg-[#FAECE7] border-[#B85E47]/45',
  },
  {
    key: 'camera',
    label: '景点',
    defaultCategory: '景点',
    Icon: Camera,
    colorClass: 'text-[#5C7756] bg-[#EDF2E7] border-[#A9B99A]',
  },
  {
    key: 'train',
    label: '交通',
    defaultCategory: '交通',
    Icon: TrainFront,
    colorClass: 'text-[#4C6D73] bg-[#E8F1F2] border-[#A5C6CC]',
  },
  {
    key: 'shopping',
    label: '购物',
    defaultCategory: '购物',
    Icon: ShoppingBag,
    colorClass: 'text-[#B85E47] bg-[#FAECE7] border-[#B85E47]/40',
  },
  {
    key: 'coffee',
    label: '咖啡馆',
    defaultCategory: '咖啡馆',
    Icon: Coffee,
    colorClass: 'text-[#7A543E] bg-[#F3E9DC] border-[#D8C4A4]',
  },
  {
    key: 'compass',
    label: '活动',
    defaultCategory: '活动',
    Icon: Compass,
    colorClass: 'text-[#5C7756] bg-[#EDF2E7] border-[#A9B99A]',
  },
  {
    key: 'ticket',
    label: '票务',
    defaultCategory: '活动',
    Icon: Ticket,
    colorClass: 'text-[#B85E47] bg-[#FAECE7] border-[#B85E47]/40',
  },
  {
    key: 'pin',
    label: '其他',
    defaultCategory: '其他',
    Icon: MapPin,
    colorClass: 'text-[#49382C] bg-[#F5EDDC] border-[#D8C4A4]',
  },
];

export function getDefaultIconForCategory(
  category: ItineraryCategory
): ItineraryIconKey {
  switch (category) {
    case '机场':
      return 'plane';
    case '住宿':
      return 'bed';
    case '餐饮':
      return 'utensils';
    case '景点':
      return 'camera';
    case '交通':
      return 'train';
    case '购物':
      return 'shopping';
    case '咖啡馆':
      return 'coffee';
    case '活动':
    case '体验':
      return 'compass';
    case '其他':
    default:
      return 'pin';
  }
}

export function getCategoryForIcon(iconKey: ItineraryIconKey): ItineraryCategory {
  return (
    ITINERARY_ICON_OPTIONS.find((opt) => opt.key === iconKey)?.defaultCategory ??
    '景点'
  );
}

export function resolveItineraryIcon(
  category: ItineraryCategory,
  customIcon?: ItineraryIconKey
): IconOption {
  const key = customIcon ?? getDefaultIconForCategory(category);
  return (
    ITINERARY_ICON_OPTIONS.find((opt) => opt.key === key) ??
    ITINERARY_ICON_OPTIONS[3]
  );
}
