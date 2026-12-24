import { getLocale } from '../i18n/locales.ts';

const fallback = [
  { code: 'CNY', zh: '人民币', en: 'Chinese Yuan', aliases: ['中国', 'China'] },
  { code: 'EUR', zh: '欧元', en: 'Euro', aliases: ['欧洲', 'Europe', '法国', 'France', '葡萄牙', 'Portugal', '德国', 'Germany', '意大利', 'Italy', '西班牙', 'Spain'] },
  { code: 'GBP', zh: '英镑', en: 'British Pound', aliases: ['英国', 'United Kingdom', 'UK', 'England'] },
  { code: 'JPY', zh: '日元', en: 'Japanese Yen', aliases: ['日本', 'Japan'] },
  { code: 'MYR', zh: '马来西亚林吉特', en: 'Malaysian Ringgit', aliases: ['马币', '马来西亚', 'Malaysia'] },
  { code: 'SGD', zh: '新加坡元', en: 'Singapore Dollar', aliases: ['新加坡', 'Singapore'] },
  { code: 'THB', zh: '泰铢', en: 'Thai Baht', aliases: ['泰国', 'Thailand'] },
  { code: 'USD', zh: '美元', en: 'US Dollar', aliases: ['美国', 'United States', 'USA', 'America'] },
];

// Most ISO currency codes begin with the region code. Shared currencies need multiple regions.
const regions: Record<string, string> = {
  ANG: 'CW SX', AUD: 'AU KI NR TV', CHF: 'CH LI', DKK: 'DK FO GL',
  EUR: 'AT BE BG CY DE EE ES FI FR GR HR IE IT LT LU LV MT NL PT SI SK AD MC ME SM VA XK',
  GBP: 'GB GG IM JE', NZD: 'NZ CK NU TK', USD: 'US EC FM MH PW PA PR SV TL',
  XAF: 'CM CF CG GA GQ TD', XCD: 'AG AI DM GD KN LC MS VC', XCG: 'CW SX',
  XOF: 'BJ BF CI GW ML NE SN TG', XPF: 'PF NC WF', XDR: '', XSU: '',
};

type Currency = typeof fallback[number] & { name?: string };

export function listCurrencies(intl: Partial<typeof Intl> = Intl): Currency[] {
  if (!intl.supportedValuesOf || !intl.DisplayNames) return fallback;
  try {
    const locale = getLocale();
    const names = new intl.DisplayNames(locale, { type: 'currency' });
    const countriesLocal = new intl.DisplayNames(locale, { type: 'region' });
    const zh = new intl.DisplayNames('zh-CN', { type: 'currency' });
    const en = new intl.DisplayNames('en', { type: 'currency' });
    const countryZh = new intl.DisplayNames('zh-CN', { type: 'region' });
    const countryEn = new intl.DisplayNames('en', { type: 'region' });
    return intl.supportedValuesOf('currency').map(code => {
      const countries = (regions[code] ?? code.slice(0, 2)).split(' ').filter(Boolean);
      const aliases = countries.flatMap(id => [countryZh.of(id) ?? id, countryEn.of(id) ?? id]);
      if (locale !== 'zh-CN' && locale !== 'en') aliases.push(...countries.map(id => countriesLocal.of(id) ?? id));
      aliases.push(...(fallback.find(c => c.code === code)?.aliases ?? []));
      return { code, name: names.of(code), zh: zh.of(code) ?? code, en: en.of(code) ?? code, aliases };
    });
  } catch {
    // Older implementations may reject the currency type.
    return fallback;
  }
}

export function prioritizeCurrencies(currencies: Currency[], preferred: string[]) {
  const byCode = new Map(currencies.map(c => [c.code, c]));
  const codes = new Set([...preferred, ...byCode.keys()]);
  return Array.from(codes).flatMap(code => byCode.get(code) ?? []);
}

export function searchCurrencies(currencies: Currency[], query: string) {
  const term = query.trim().toLowerCase();
  return currencies.filter(({ code, name, zh, en, aliases }) =>
    [code, name ?? '', zh, en, ...aliases].some(name => name.toLowerCase().includes(term))
  );
}
