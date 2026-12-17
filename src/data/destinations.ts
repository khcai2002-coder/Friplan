import { CITIES } from './cities.ts';
export { DESTINATION_PRESETS } from './cities.ts';

export type Destination = { country: string; city: string };

function region(country: string, countryCode: string, countryEn: string, lat: number, lng: number, zoom = 5, ...aliases: string[]) {
  return { country, countryCode, countryEn, lat, lng, zoom, aliases };
}

// The picker and the overview map share the same list.
export const COUNTRY_PRESETS = [
  region('马来西亚', 'MY', 'MALAYSIA', 4.2, 109.5, 4),
  region('泰国', 'TH', 'THAILAND', 15.1, 101),
  region('新加坡', 'SG', 'SINGAPORE', 1.35, 103.82, 6),
  region('印度尼西亚', 'ID', 'INDONESIA', -2.5, 118, 4, '印尼'),
  region('越南', 'VN', 'VIETNAM', 16, 106.5),
  region('菲律宾', 'PH', 'PHILIPPINES', 12.4, 122),
  region('柬埔寨', 'KH', 'CAMBODIA', 12.6, 105),
  region('老挝', 'LA', 'LAOS', 18, 103),
  region('缅甸', 'MM', 'MYANMAR', 21, 96),
  region('文莱', 'BN', 'BRUNEI', 4.5, 114.7, 6),
  region('中国', 'CN', 'CHINA', 35, 104, 4),
  region('中国香港', 'HK', 'HONG KONG', 22.35, 114.15, 6),
  region('中国澳门', 'MO', 'MACAO', 22.16, 113.55, 6, 'Macau'),
  region('中国台湾', 'TW', 'TAIWAN', 23.7, 121, 6),
  region('日本', 'JP', 'JAPAN', 36, 138),
  region('韩国', 'KR', 'SOUTH KOREA', 36.3, 127.8),
  region('蒙古', 'MN', 'MONGOLIA', 46.8, 103, 4),
  region('印度', 'IN', 'INDIA', 22, 79, 4),
  region('尼泊尔', 'NP', 'NEPAL', 28.3, 84),
  region('不丹', 'BT', 'BHUTAN', 27.5, 90.4, 6),
  region('斯里兰卡', 'LK', 'SRI LANKA', 7.8, 80.7, 6),
  region('马尔代夫', 'MV', 'MALDIVES', 3.2, 73.2),
  region('阿联酋', 'AE', 'UNITED ARAB EMIRATES', 24, 54, 5, 'UAE'),
  region('卡塔尔', 'QA', 'QATAR', 25.3, 51.2, 6),
  region('沙特阿拉伯', 'SA', 'SAUDI ARABIA', 24, 45),
  region('土耳其', 'TR', 'TURKEY', 39, 35),
  region('格鲁吉亚', 'GE', 'GEORGIA', 42.2, 43.5),
  region('英国', 'GB', 'UNITED KINGDOM', 54.5, -3, 5, 'UK', 'England'),
  region('爱尔兰', 'IE', 'IRELAND', 53.3, -8),
  region('法国', 'FR', 'FRANCE', 46.6, 2.4),
  region('德国', 'DE', 'GERMANY', 51, 10),
  region('瑞士', 'CH', 'SWITZERLAND', 46.8, 8.2, 6),
  region('奥地利', 'AT', 'AUSTRIA', 47.6, 14.2),
  region('意大利', 'IT', 'ITALY', 42.5, 12.5),
  region('西班牙', 'ES', 'SPAIN', 40.2, -3.7),
  region('葡萄牙', 'PT', 'PORTUGAL', 39.6, -8),
  region('荷兰', 'NL', 'NETHERLANDS', 52.2, 5.4, 6),
  region('比利时', 'BE', 'BELGIUM', 50.6, 4.6, 6),
  region('希腊', 'GR', 'GREECE', 39, 22.5),
  region('克罗地亚', 'HR', 'CROATIA', 45, 16),
  region('捷克', 'CZ', 'CZECHIA', 49.8, 15.5),
  region('波兰', 'PL', 'POLAND', 52, 19),
  region('匈牙利', 'HU', 'HUNGARY', 47.2, 19.5),
  region('俄罗斯', 'RU', 'RUSSIA', 60, 90, 4),
  region('冰岛', 'IS', 'ICELAND', 65, -19),
  region('挪威', 'NO', 'NORWAY', 64, 12, 4),
  region('瑞典', 'SE', 'SWEDEN', 62, 16, 4),
  region('芬兰', 'FI', 'FINLAND', 64, 26, 4),
  region('丹麦', 'DK', 'DENMARK', 56, 10),
  region('美国', 'US', 'UNITED STATES', 39, -98, 4, 'USA'),
  region('加拿大', 'CA', 'CANADA', 56, -106, 4),
  region('墨西哥', 'MX', 'MEXICO', 23.6, -102.5, 4),
  region('古巴', 'CU', 'CUBA', 21.5, -79),
  region('哥斯达黎加', 'CR', 'COSTA RICA', 9.9, -84),
  region('巴西', 'BR', 'BRAZIL', -14, -52, 4),
  region('阿根廷', 'AR', 'ARGENTINA', -36, -64, 4),
  region('智利', 'CL', 'CHILE', -33, -71, 4),
  region('秘鲁', 'PE', 'PERU', -9, -75),
  region('哥伦比亚', 'CO', 'COLOMBIA', 4, -73),
  region('澳大利亚', 'AU', 'AUSTRALIA', -25, 134, 4),
  region('新西兰', 'NZ', 'NEW ZEALAND', -41, 173),
  region('斐济', 'FJ', 'FIJI', -17.8, 178.5, 6),
];

export type DestinationOption = typeof COUNTRY_PRESETS[number] | typeof CITIES[string][number];

export function destinationNames(option: DestinationOption) {
  return 'city' in option
    ? [option.city, option.cityEn, ...option.aliases]
    : [option.country, option.countryEn, option.countryCode, ...option.aliases];
}

export function filterDestinations<T extends DestinationOption>(options: T[], query: string) {
  const term = query.trim().toLowerCase();
  return options.filter(option => destinationNames(option).some(name => name.toLowerCase().includes(term)));
}

export function matchDestination<T extends DestinationOption>(options: T[], query: string) {
  const term = query.trim().toLowerCase();
  return options.find(option => destinationNames(option).some(name => name.toLowerCase() === term));
}

export function getCities(country: string) {
  const region = matchDestination(COUNTRY_PRESETS, country);
  return region ? CITIES[region.countryCode] : [];
}

export function getDestinationPreset({ country, city }: Destination) {
  const region = matchDestination(COUNTRY_PRESETS, country);
  return region && (matchDestination(CITIES[region.countryCode], city) ?? region);
}
