import type { ItineraryIconKey } from '../types/trip';

export interface PlaceSuggestion {
  id: string;
  cityKeyword: string;
  name: string;
  area: string;
  lat?: number;
  lng?: number;
  icon: ItineraryIconKey;
}

export const CITY_CENTERS = {
  lisbon: { lat: 38.7138, lng: -9.1394 },
  kyoto: { lat: 35.0116, lng: 135.7681 },
  penang: { lat: 5.4163, lng: 100.3354 },
  paris: { lat: 48.8566, lng: 2.3522 },
};

export function mockCityCenter(destination: string) {
  if (/里斯本|lisbon|lisboa/i.test(destination)) return CITY_CENTERS.lisbon;
  if (/京都|kyoto/i.test(destination)) return CITY_CENTERS.kyoto;
  if (/槟城|penang/i.test(destination)) return CITY_CENTERS.penang;
  if (/巴黎|paris/i.test(destination)) return CITY_CENTERS.paris;
  if (/清迈|chiang mai/i.test(destination)) return { lat: 18.7883, lng: 98.9853 };
}

export const PLACE_SUGGESTIONS: PlaceSuggestion[] = [
  // Lisbon landmarks
  {
    id: 'pl-lsb-1',
    cityKeyword: '里斯本',
    name: '贝伦塔 Torre de Belém',
    area: 'Belém 河岸区',
    lat: 38.6916,
    lng: -9.216,
    icon: 'camera',
  },
  {
    id: 'pl-lsb-2',
    cityKeyword: '里斯本',
    name: '热罗尼莫斯修道院 Mosteiro dos Jerónimos',
    area: 'Belém 老街',
    lat: 38.6979,
    lng: -9.2066,
    icon: 'ticket',
  },
  {
    id: 'pl-lsb-3',
    cityKeyword: '里斯本',
    name: 'Time Out Market 美食市集',
    area: 'Cais do Sodré',
    lat: 38.7071,
    lng: -9.146,
    icon: 'utensils',
  },
  {
    id: 'pl-lsb-4',
    cityKeyword: '里斯本',
    name: '粉色街道 Pink Street & 咖啡馆',
    area: 'Baixa-Chiado 街区',
    lat: 38.7078,
    lng: -9.1434,
    icon: 'coffee',
  },
  {
    id: 'pl-lsb-5',
    cityKeyword: '里斯本',
    name: '圣胡斯塔升降机 Elevador de Santa Justa',
    area: 'Baixa 老城中心',
    lat: 38.7121,
    lng: -9.1394,
    icon: 'camera',
  },
  {
    id: 'pl-lsb-6',
    cityKeyword: '里斯本',
    name: '圣若热城堡 Castelo de São Jorge',
    area: 'Alfama 山顶',
    lat: 38.7139,
    lng: -9.1335,
    icon: 'ticket',
  },
  {
    id: 'pl-lsb-7',
    cityKeyword: '里斯本',
    name: '里斯本国际机场 Humberto Delgado',
    area: '空港航站楼',
    lat: 38.7684,
    lng: -9.1286,
    icon: 'plane',
  },
  {
    id: 'pl-lsb-8',
    cityKeyword: '里斯本',
    name: 'Manteigaria 蛋挞店',
    area: 'Chiado 百年街角',
    lat: 38.7107,
    lng: -9.1434,
    icon: 'coffee',
  },
  {
    id: 'pl-lsb-9',
    cityKeyword: '里斯本',
    name: '辛特拉佩纳宫 Palácio da Pena',
    area: 'Sintra 彩色山城',
    lat: 38.7876,
    lng: -9.3906,
    icon: 'camera',
  },
  // Kyoto landmarks
  {
    id: 'pl-kyo-1',
    cityKeyword: '京都',
    name: '清水寺与二年坂石板路',
    area: '东山区',
    lat: 34.9949,
    lng: 135.785,
    icon: 'camera',
  },
  {
    id: 'pl-kyo-2',
    cityKeyword: '京都',
    name: '锦市场手信与抹茶小吃街',
    area: '中京区',
    lat: 35.005,
    lng: 135.7649,
    icon: 'utensils',
  },
  {
    id: 'pl-kyo-3',
    cityKeyword: '京都',
    name: '伏见稻荷大社千本鸟居',
    area: '伏见区',
    lat: 34.9671,
    lng: 135.7727,
    icon: 'camera',
  },
  {
    id: 'pl-kyo-4',
    cityKeyword: '京都',
    name: '京都站新干线与手信街',
    area: '下京区',
    lat: 34.9855,
    lng: 135.7588,
    icon: 'train',
  },
  {
    id: 'pl-kyo-5',
    cityKeyword: '京都',
    name: '岚山渡月桥与竹林小径',
    area: '右京区',
    lat: 35.0135,
    lng: 135.6778,
    icon: 'compass',
  },
  // Penang landmarks
  {
    id: 'pl-pen-1',
    cityKeyword: '槟城',
    name: '升旗山缆车观景台',
    area: 'Air Itam 山顶',
    lat: 5.4243,
    lng: 100.2698,
    icon: 'camera',
  },
  {
    id: 'pl-pen-2',
    cityKeyword: '槟城',
    name: '汕头街夜市四大天王小吃',
    area: 'George Town 老城',
    lat: 5.4163,
    lng: 100.3327,
    icon: 'utensils',
  },
  {
    id: 'pl-pen-3',
    cityKeyword: '槟城',
    name: '姓周桥海边木屋日落',
    area: 'Weld Quay 海岸',
    lat: 5.4125,
    lng: 100.3404,
    icon: 'compass',
  },
  // Paris landmarks
  {
    id: 'pl-par-1',
    cityKeyword: '巴黎',
    name: '卢浮宫与杜乐丽花园',
    area: '塞纳河右岸 1区',
    lat: 48.8606,
    lng: 2.3376,
    icon: 'camera',
  },
  {
    id: 'pl-par-2',
    cityKeyword: '巴黎',
    name: '花神咖啡馆 Café de Flore',
    area: '圣日耳曼左岸 6区',
    lat: 48.8541,
    lng: 2.3325,
    icon: 'coffee',
  },
  {
    id: 'pl-par-3',
    cityKeyword: '巴黎',
    name: '埃菲尔铁塔与战神广场草坪',
    area: '7区 塞纳河畔',
    lat: 48.8584,
    lng: 2.2945,
    icon: 'camera',
  },
  // General fallback places for any newly created trip
  {
    id: 'pl-gen-1',
    cityKeyword: '',
    name: '老城广场与手冲咖啡馆',
    area: '市中心步行区',
    icon: 'coffee',
  },
  {
    id: 'pl-gen-2',
    cityKeyword: '',
    name: '当地特色夜市与伴手礼街',
    area: '河岸商圈',
    icon: 'shopping',
  },
  {
    id: 'pl-gen-3',
    cityKeyword: '',
    name: '观景山丘日落步道',
    area: '城郊高地',
    icon: 'compass',
  },
  {
    id: 'pl-gen-4',
    cityKeyword: '',
    name: '中心火车站 / 机场快线口',
    area: '交通枢纽',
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
