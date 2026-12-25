import { COUNTRY_PRESETS, DESTINATION_PRESETS, type Destination } from '../data/destinations.ts';
import { tr } from '../i18n/translate.ts';

export interface TicketCountryMeta {
  country: string;
  countryEn: string;
  countryCode: string;
  city: string;
  cityEn: string;
  airportCode: string;
  wishSignature: string;
  isLatinScript: boolean;
}

interface CountryWishRule {
  keywords: string[];
  country: string;
  countryEn: string;
  countryCode: string;
  wishSignature: string;
  isLatinScript: boolean;
}

const COUNTRY_WISH_RULES: CountryWishRule[] = [
  {
    keywords: ['葡萄牙', '里斯本', '波尔图', 'portugal', 'lisbon'],
    country: '葡萄牙',
    countryEn: 'PORTUGAL',
    countryCode: 'PT',
    wishSignature: 'Boa viagem!',
    isLatinScript: true,
  },
  {
    keywords: ['日本', '京都', '东京', '大阪', '北海道', '冲绳', '奈良', 'japan'],
    country: '日本',
    countryEn: 'JAPAN',
    countryCode: 'JP',
    wishSignature: '良い旅を',
    isLatinScript: false,
  },
  {
    keywords: ['马来西亚', '槟城', '吉隆坡', '沙巴', '马六甲', '兰卡威', 'malaysia'],
    country: '马来西亚',
    countryEn: 'MALAYSIA',
    countryCode: 'MY',
    wishSignature: 'Selamat bercuti!',
    isLatinScript: true,
  },
  {
    keywords: ['泰国', '清迈', '曼谷', '普吉', 'thailand'],
    country: '泰国',
    countryEn: 'THAILAND',
    countryCode: 'TH',
    wishSignature: 'เที่ยวให้สนุกนะ',
    isLatinScript: false,
  },
  {
    keywords: ['韩国', '首尔', '济州', '釜山', 'korea'],
    country: '韩国',
    countryEn: 'SOUTH KOREA',
    countryCode: 'KR',
    wishSignature: '즐거운 여행 되세요',
    isLatinScript: false,
  },
  {
    keywords: ['法国', '巴黎', '普罗旺斯', '尼斯', 'france'],
    country: '法国',
    countryEn: 'FRANCE',
    countryCode: 'FR',
    wishSignature: 'Bon voyage!',
    isLatinScript: true,
  },
  {
    keywords: ['意大利', '罗马', '威尼斯', '佛罗伦萨', '米兰', 'italy'],
    country: '意大利',
    countryEn: 'ITALY',
    countryCode: 'IT',
    wishSignature: 'Buon viaggio!',
    isLatinScript: true,
  },
  {
    keywords: ['西班牙', '巴塞罗那', '马德里', '塞维利亚', 'spain'],
    country: '西班牙',
    countryEn: 'SPAIN',
    countryCode: 'ES',
    wishSignature: '¡Buen viaje!',
    isLatinScript: true,
  },
  {
    keywords: ['德国', '柏林', '慕尼黑', 'germany'],
    country: '德国',
    countryEn: 'GERMANY',
    countryCode: 'DE',
    wishSignature: 'Gute Reise!',
    isLatinScript: true,
  },
  {
    keywords: ['瑞士', '苏黎世', '因特拉肯', 'switzerland'],
    country: '瑞士',
    countryEn: 'SWITZERLAND',
    countryCode: 'CH',
    wishSignature: 'Gute Reise!',
    isLatinScript: true,
  },
  {
    keywords: ['英国', '伦敦', '爱丁堡', 'uk', 'england'],
    country: '英国',
    countryEn: 'UNITED KINGDOM',
    countryCode: 'GB',
    wishSignature: 'Have a lovely trip!',
    isLatinScript: true,
  },
  {
    keywords: ['新加坡', 'singapore'],
    country: '新加坡',
    countryEn: 'SINGAPORE',
    countryCode: 'SG',
    wishSignature: 'Happy travels!',
    isLatinScript: true,
  },
  {
    keywords: ['印度尼西亚', '印尼', '巴厘岛', 'indonesia'],
    country: '印度尼西亚',
    countryEn: 'INDONESIA',
    countryCode: 'ID',
    wishSignature: 'Selamat berlibur!',
    isLatinScript: true,
  },
  {
    keywords: ['越南', '河内', '胡志明', '岘港', 'vietnam'],
    country: '越南',
    countryEn: 'VIETNAM',
    countryCode: 'VN',
    wishSignature: 'Chúc đi vui vẻ',
    isLatinScript: true,
  },
  {
    keywords: ['美国', '纽约', '洛杉矶', '旧金山', 'usa'],
    country: '美国',
    countryEn: 'UNITED STATES',
    countryCode: 'US',
    wishSignature: 'Happy travels!',
    isLatinScript: true,
  },
  {
    keywords: ['澳大利亚', '悉尼', '墨尔本', 'australia'],
    country: '澳大利亚',
    countryEn: 'AUSTRALIA',
    countryCode: 'AU',
    wishSignature: 'Have a great trip!',
    isLatinScript: true,
  },
  {
    keywords: ['新西兰', '皇后镇', '奥克兰', 'new zealand'],
    country: '新西兰',
    countryEn: 'NEW ZEALAND',
    countryCode: 'NZ',
    wishSignature: 'Haere rā!',
    isLatinScript: true,
  },
  {
    keywords: ['中国', '云南', '大理', '成都', '北京', '上海', '杭州', '济南', '新疆', '西藏'],
    country: '中国',
    countryEn: 'CHINA',
    countryCode: 'CN',
    wishSignature: '旅途愉快',
    isLatinScript: false,
  },
];

const WEEKDAY_KEYS = [
  'weekday.sun', 'weekday.mon', 'weekday.tue', 'weekday.wed', 'weekday.thu', 'weekday.fri', 'weekday.sat',
] as const;

const CITY_AIRPORT_RULES: Array<{
  keywords: string[];
  cityEn: string;
  airportCode: string;
}> = [
  { keywords: ['里斯本', 'lisbon'], cityEn: 'LISBON', airportCode: 'LIS' },
  { keywords: ['波尔图', 'porto'], cityEn: 'PORTO', airportCode: 'OPO' },
  { keywords: ['京都', 'kyoto'], cityEn: 'KYOTO', airportCode: 'KIX' },
  { keywords: ['东京', 'tokyo'], cityEn: 'TOKYO', airportCode: 'NRT' },
  { keywords: ['大阪', 'osaka'], cityEn: 'OSAKA', airportCode: 'KIX' },
  { keywords: ['槟城', 'penang'], cityEn: 'PENANG', airportCode: 'PEN' },
  { keywords: ['吉隆坡', 'kuala lumpur'], cityEn: 'KUALA LUMPUR', airportCode: 'KUL' },
  { keywords: ['巴黎', 'paris'], cityEn: 'PARIS', airportCode: 'CDG' },
  { keywords: ['清迈', 'chiang mai'], cityEn: 'CHIANG MAI', airportCode: 'CNX' },
  { keywords: ['曼谷', 'bangkok'], cityEn: 'BANGKOK', airportCode: 'BKK' },
  { keywords: ['首尔', 'seoul'], cityEn: 'SEOUL', airportCode: 'ICN' },
  { keywords: ['伦敦', 'london'], cityEn: 'LONDON', airportCode: 'LHR' },
  { keywords: ['罗马', 'rome'], cityEn: 'ROME', airportCode: 'FCO' },
  { keywords: ['巴塞罗那', 'barcelona'], cityEn: 'BARCELONA', airportCode: 'BCN' },
  { keywords: ['新加坡', 'singapore'], cityEn: 'SINGAPORE', airportCode: 'SIN' },
  { keywords: ['巴厘岛', 'bali'], cityEn: 'BALI', airportCode: 'DPS' },
  { keywords: ['纽约', 'new york'], cityEn: 'NEW YORK', airportCode: 'JFK' },
  { keywords: ['悉尼', 'sydney'], cityEn: 'SYDNEY', airportCode: 'SYD' },
];

export function formatDestination({ country, city }: Destination): string {
  return city.trim() ? `${country.trim()} · ${city.trim()}` : country.trim();
}

const countryAliases = new Map([
  ['香港', '中国香港'], ['澳门', '中国澳门'], ['台湾', '中国台湾'], ['印尼', '印度尼西亚'],
  ['USA', '美国'], ['UK', '英国'], ['ENGLAND', '英国'], ['KOREA', '韩国'],
]);

export function splitDestination(destination: string): Destination {
  const text = destination.trim();
  const [label, ...rest] = text.split('·');
  const name = countryAliases.get(label.trim().toUpperCase()) ?? label.trim();
  const region = COUNTRY_PRESETS.find(p => p.country === name || p.countryEn === name.toUpperCase());
  if (region || rest.length) return { country: region?.country ?? name, city: rest.join('·').trim() };

  // Older trips accepted a bare city or a free-form country and place.
  const lower = text.toLowerCase();
  const preset = DESTINATION_PRESETS.find(p => p.city === text || p.aliases.includes(lower));
  if (preset) return { country: preset.country, city: text };
  const rule = COUNTRY_WISH_RULES.find(r => r.keywords.some(k => lower.includes(k)));
  if (!rule) return { country: text, city: '' };
  const prefix = [rule.country, rule.countryEn].find(n => lower.startsWith(n.toLowerCase()));
  const city = prefix ? text.slice(prefix.length).replace(/^[・,，/\s]+/, '') : text;
  return { country: rule.country, city };
}

export function getTicketCountryMeta(destination: string): TicketCountryMeta {
  const { country, city } = splitDestination(destination);
  const region = COUNTRY_PRESETS.find(p => p.country === country);
  const matched = COUNTRY_WISH_RULES.find(r => r.country === country)
    ?? (region && { ...region, wishSignature: tr('ticket.fallbackWish'), isLatinScript: false });
  const lower = (city || country).toLowerCase();
  const matchedCity = CITY_AIRPORT_RULES.find((rule) =>
    rule.keywords.some((kw) => lower.includes(kw.toLowerCase()))
  );

  if (matched) {
    return {
      country: matched.country,
      countryEn: matched.countryEn,
      countryCode: matched.countryCode,
      city,
      cityEn: matchedCity?.cityEn ?? matched.countryEn,
      airportCode: matchedCity?.airportCode ?? `${matched.countryCode}X`,
      wishSignature: matched.wishSignature,
      isLatinScript: matched.isLatinScript,
    };
  }

  const fallbackCountry = country || tr('ticket.fallbackCountry');
  return {
    country: fallbackCountry,
    countryEn: 'JOURNEY',
    countryCode: 'FP',
    city,
    cityEn: matchedCity?.cityEn ?? (city || fallbackCountry).toUpperCase(),
    airportCode: matchedCity?.airportCode ?? 'FRP',
    wishSignature: tr('ticket.fallbackWish'),
    isLatinScript: false,
  };
}

export function formatTicketDateRange(startDate: string, endDate: string): string {
  const s = startDate.replace(/-/g, '.');
  const e = endDate.replace(/-/g, '.');
  if (!e || s === e) return s;
  return `${s} – ${e}`;
}

export interface BoardingPassDateParts {
  monthDay: string;
  weekdayYear: string;
  codeDigits: string;
}

export function formatBoardingPassDate(isoDate: string): BoardingPassDateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) {
    return {
      monthDay: isoDate || '--/--',
      weekdayYear: '',
      codeDigits: '0000',
    };
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const weekdayKey = WEEKDAY_KEYS[utcDate.getUTCDay()];
  const weekday = weekdayKey ? tr(weekdayKey) : '';
  return {
    monthDay: `${match[2]}/${match[3]}`,
    weekdayYear: `${weekday} · ${match[1]}`,
    codeDigits: `${match[2]}${match[3]}`,
  };
}

export function generateBarcodeBars(
  seed: string,
  totalWidth = 210
): Array<{ x: number; width: number }> {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: Array<{ x: number; width: number }> = [];
  let cursor = 0;
  let step = 0;
  const widths = [1.5, 2.6, 1.2, 3.4, 1.8, 2.2, 1.3, 3.8];
  const gaps = [1.6, 2.4, 1.4, 2.8, 1.8, 2.1];

  while (cursor < totalWidth - 3) {
    hash = Math.imul(hash ^ (step + 31), 2246822519) >>> 0;
    const w = widths[hash % widths.length];
    const g = gaps[(hash >>> 5) % gaps.length];
    if (cursor + w <= totalWidth) {
      bars.push({ x: Number(cursor.toFixed(1)), width: w });
    }
    cursor += w + g;
    step += 1;
  }
  return bars;
}
