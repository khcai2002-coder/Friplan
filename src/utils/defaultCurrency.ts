import { COUNTRY_PRESETS } from '../data/destinations.ts';
import { listCurrencies } from './currencies.ts';
import { splitDestination } from './tripTicketMeta.ts';

const storageKey = 'friplan_last_currency';

// splitDestination normalizes Chinese and English names to the same preset.
const currencyByRegion: Record<string, string> = {
  MY: 'MYR', TH: 'THB', SG: 'SGD', ID: 'IDR', VN: 'VND', PH: 'PHP',
  KH: 'KHR', LA: 'LAK', MM: 'MMK', BN: 'BND', CN: 'CNY', HK: 'HKD',
  MO: 'MOP', TW: 'TWD', JP: 'JPY', KR: 'KRW', MN: 'MNT', IN: 'INR',
  NP: 'NPR', BT: 'BTN', LK: 'LKR', MV: 'MVR', AE: 'AED', QA: 'QAR',
  SA: 'SAR', TR: 'TRY', GE: 'GEL', GB: 'GBP', IE: 'EUR', FR: 'EUR',
  DE: 'EUR', CH: 'CHF', AT: 'EUR', IT: 'EUR', ES: 'EUR', PT: 'EUR',
  NL: 'EUR', BE: 'EUR', GR: 'EUR', HR: 'EUR', CZ: 'CZK', PL: 'PLN',
  HU: 'HUF', RU: 'RUB', IS: 'ISK', NO: 'NOK', SE: 'SEK', FI: 'EUR',
  DK: 'DKK', US: 'USD', CA: 'CAD', MX: 'MXN', CU: 'CUP', CR: 'CRC',
  BR: 'BRL', AR: 'ARS', CL: 'CLP', PE: 'PEN', CO: 'COP', AU: 'AUD',
  NZ: 'NZD', FJ: 'FJD',
};

export function resolveDefaultCurrency(destination: string, lastUsed: string | null, list = listCurrencies) {
  const currencies = lastUsed ? list() : undefined;
  if (lastUsed && /^[A-Z]{3}$/.test(lastUsed) && currencies?.some(c => c.code === lastUsed)) {
    return lastUsed;
  }
  const { country } = splitDestination(destination);
  if (!country) return 'MYR';
  const region = COUNTRY_PRESETS.find(p => p.country === country)?.countryCode;
  if (region && currencyByRegion[region]) return currencyByRegion[region];

  let supported: string[] | undefined;
  try {
    supported = Intl.supportedValuesOf?.('currency');
  } catch { /* Older engines may reject the currency key. */ }
  return (currencies ?? list()).find(c =>
    c.aliases.includes(country) && (!supported || supported.includes(c.code))
  )?.code ?? 'MYR';
}

export function defaultCurrency(destination: string) {
  let lastUsed = null;
  try {
    lastUsed = localStorage.getItem(storageKey);
  } catch { /* Storage may be disabled. */ }
  return resolveDefaultCurrency(destination, lastUsed);
}

export function rememberCurrency(currency: string) {
  try {
    localStorage.setItem(storageKey, currency);
  } catch { /* Saving a preference is optional. */ }
}
