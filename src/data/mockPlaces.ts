import type { ItineraryIconKey } from '../types/trip';

export interface PlaceSuggestion {
  id: string;
  cityKeyword: string;
  name: string;
  area: string;
  mapX: number;
  mapY: number;
  icon: ItineraryIconKey;
}

export const PLACE_SUGGESTIONS: PlaceSuggestion[] = [
  // Lisbon landmarks
  {
    id: 'pl-lsb-1',
    cityKeyword: '里斯本',
    name: '贝伦塔 Torre de Belém',
    area: 'Belém 河岸区',
    mapX: 16,
    mapY: 74,
    icon: 'camera',
  },
  {
    id: 'pl-lsb-2',
    cityKeyword: '里斯本',
    name: '热罗尼莫斯修道院 Mosteiro dos Jerónimos',
    area: 'Belém 老街',
    mapX: 24,
    mapY: 66,
    icon: 'ticket',
  },
  {
    id: 'pl-lsb-3',
    cityKeyword: '里斯本',
    name: 'Time Out Market 美食市集',
    area: 'Cais do Sodré',
    mapX: 46,
    mapY: 76,
    icon: 'utensils',
  },
  {
    id: 'pl-lsb-4',
    cityKeyword: '里斯本',
    name: '粉色街道 Pink Street & 咖啡馆',
    area: 'Baixa-Chiado 街区',
    mapX: 52,
    mapY: 64,
    icon: 'coffee',
  },
  {
    id: 'pl-lsb-5',
    cityKeyword: '里斯本',
    name: '圣胡斯塔升降机 Elevador de Santa Justa',
    area: 'Baixa 老城中心',
    mapX: 60,
    mapY: 50,
    icon: 'camera',
  },
  {
    id: 'pl-lsb-6',
    cityKeyword: '里斯本',
    name: '圣若热城堡 Castelo de São Jorge',
    area: 'Alfama 山顶',
    mapX: 74,
    mapY: 42,
    icon: 'ticket',
  },
  {
    id: 'pl-lsb-7',
    cityKeyword: '里斯本',
    name: '里斯本国际机场 Humberto Delgado',
    area: '空港航站楼',
    mapX: 84,
    mapY: 22,
    icon: 'plane',
  },
  {
    id: 'pl-lsb-8',
    cityKeyword: '里斯本',
    name: 'Manteigaria 蛋挞店',
    area: 'Chiado 百年街角',
    mapX: 48,
    mapY: 60,
    icon: 'coffee',
  },
  {
    id: 'pl-lsb-9',
    cityKeyword: '里斯本',
    name: '辛特拉佩纳宫 Palácio da Pena',
    area: 'Sintra 彩色山城',
    mapX: 22,
    mapY: 36,
    icon: 'camera',
  },
  // Kyoto landmarks
  {
    id: 'pl-kyo-1',
    cityKeyword: '京都',
    name: '清水寺与二年坂石板路',
    area: '东山区',
    mapX: 74,
    mapY: 54,
    icon: 'camera',
  },
  {
    id: 'pl-kyo-2',
    cityKeyword: '京都',
    name: '锦市场手信与抹茶小吃街',
    area: '中京区',
    mapX: 52,
    mapY: 48,
    icon: 'utensils',
  },
  {
    id: 'pl-kyo-3',
    cityKeyword: '京都',
    name: '伏见稻荷大社千本鸟居',
    area: '伏见区',
    mapX: 68,
    mapY: 78,
    icon: 'camera',
  },
  {
    id: 'pl-kyo-4',
    cityKeyword: '京都',
    name: '京都站新干线与手信街',
    area: '下京区',
    mapX: 48,
    mapY: 72,
    icon: 'train',
  },
  {
    id: 'pl-kyo-5',
    cityKeyword: '京都',
    name: '岚山渡月桥与竹林小径',
    area: '右京区',
    mapX: 24,
    mapY: 44,
    icon: 'compass',
  },
  // Penang landmarks
  {
    id: 'pl-pen-1',
    cityKeyword: '槟城',
    name: '升旗山缆车观景台',
    area: 'Air Itam 山顶',
    mapX: 26,
    mapY: 32,
    icon: 'camera',
  },
  {
    id: 'pl-pen-2',
    cityKeyword: '槟城',
    name: '汕头街夜市四大天王小吃',
    area: 'George Town 老城',
    mapX: 58,
    mapY: 52,
    icon: 'utensils',
  },
  {
    id: 'pl-pen-3',
    cityKeyword: '槟城',
    name: '姓周桥海边木屋日落',
    area: 'Weld Quay 海岸',
    mapX: 78,
    mapY: 64,
    icon: 'compass',
  },
  // Paris landmarks
  {
    id: 'pl-par-1',
    cityKeyword: '巴黎',
    name: '卢浮宫与杜乐丽花园',
    area: '塞纳河右岸 1区',
    mapX: 46,
    mapY: 48,
    icon: 'camera',
  },
  {
    id: 'pl-par-2',
    cityKeyword: '巴黎',
    name: '花神咖啡馆 Café de Flore',
    area: '圣日耳曼左岸 6区',
    mapX: 42,
    mapY: 62,
    icon: 'coffee',
  },
  {
    id: 'pl-par-3',
    cityKeyword: '巴黎',
    name: '埃菲尔铁塔与战神广场草坪',
    area: '7区 塞纳河畔',
    mapX: 26,
    mapY: 58,
    icon: 'camera',
  },
  // General fallback places for any newly created trip
  {
    id: 'pl-gen-1',
    cityKeyword: '',
    name: '老城广场与手冲咖啡馆',
    area: '市中心步行区',
    mapX: 48,
    mapY: 50,
    icon: 'coffee',
  },
  {
    id: 'pl-gen-2',
    cityKeyword: '',
    name: '当地特色夜市与伴手礼街',
    area: '河岸商圈',
    mapX: 68,
    mapY: 66,
    icon: 'shopping',
  },
  {
    id: 'pl-gen-3',
    cityKeyword: '',
    name: '观景山丘日落步道',
    area: '城郊高地',
    mapX: 28,
    mapY: 34,
    icon: 'compass',
  },
  {
    id: 'pl-gen-4',
    cityKeyword: '',
    name: '中心火车站 / 机场快线口',
    area: '交通枢纽',
    mapX: 20,
    mapY: 72,
    icon: 'train',
  },
];

export function filterPlaceSuggestions(
  destination: string,
  query: string
): PlaceSuggestion[] {
  const dest = destination.trim().toLowerCase();
  const q = query.trim().toLowerCase();

  const cityMatched = PLACE_SUGGESTIONS.filter(
    (p) => p.cityKeyword && dest.includes(p.cityKeyword.toLowerCase())
  );
  const pool =
    cityMatched.length > 0
      ? [...cityMatched, ...PLACE_SUGGESTIONS.filter((p) => !p.cityKeyword)]
      : PLACE_SUGGESTIONS;

  if (!q) {
    return pool.slice(0, 6);
  }

  return pool
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.area.toLowerCase().includes(q) ||
        p.cityKeyword.toLowerCase().includes(q)
    )
    .slice(0, 6);
}

export function buildGoogleMapsSearchUrl(location: string, destination: string): string {
  const query = [location.trim(), destination.trim()].filter(Boolean).join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
