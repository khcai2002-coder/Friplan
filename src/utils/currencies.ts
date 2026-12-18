const fallback = [
  { code: 'CNY', zh: '人民币', en: 'Chinese Yuan' },
  { code: 'EUR', zh: '欧元', en: 'Euro' },
  { code: 'GBP', zh: '英镑', en: 'British Pound' },
  { code: 'JPY', zh: '日元', en: 'Japanese Yen' },
  { code: 'MYR', zh: '马来西亚林吉特', en: 'Malaysian Ringgit' },
  { code: 'SGD', zh: '新加坡元', en: 'Singapore Dollar' },
  { code: 'THB', zh: '泰铢', en: 'Thai Baht' },
  { code: 'USD', zh: '美元', en: 'US Dollar' },
];

export function listCurrencies(intl: Partial<typeof Intl> = Intl) {
  if (!intl.supportedValuesOf || !intl.DisplayNames) return fallback;
  try {
    const zh = new intl.DisplayNames('zh-CN', { type: 'currency' });
    const en = new intl.DisplayNames('en', { type: 'currency' });
    return intl.supportedValuesOf('currency').map(code => ({
      code, zh: zh.of(code) ?? code, en: en.of(code) ?? code,
    }));
  } catch {
    // Older implementations may reject the currency type.
    return fallback;
  }
}

export function searchCurrencies(currencies: typeof fallback, query: string) {
  const term = query.trim().toLowerCase();
  return currencies.filter(({ code, zh, en }) =>
    [code, zh, en, code === 'MYR' ? '马币' : ''].some(name => name.toLowerCase().includes(term))
  );
}
