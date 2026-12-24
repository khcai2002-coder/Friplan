import { getLocale } from '../i18n/locales.ts';
import { isShelved } from './shelf.ts';

const zeroDecimals = new Set('JPY KRW VND CLP ISK UGX PYG RWF XAF XOF XPF KMF GNF VUV DJF BIF'.split(' '));
const threeDecimals = new Set('BHD KWD OMR JOD TND IQD LYD'.split(' '));

export function currencyDecimals(currency: string) {
  const code = currency.trim().toUpperCase();
  return zeroDecimals.has(code) ? 0 : threeDecimals.has(code) ? 3 : 2;
}

// Legacy stops store major units. Fractional JPY/KRW/VND round to the nearest whole unit.
export function toMinor(major: number, currency: string) {
  return Math.round(major * 10 ** currencyDecimals(currency));
}

export function fromMinor(minor: number, currency: string) {
  return minor / 10 ** currencyDecimals(currency);
}

export function parseAmountInput(value: string, currency: string) {
  const text = value.trim();
  if (!text) return 0;
  const digits = currencyDecimals(currency);
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text) || (!digits && text.includes('.'))) return null;
  const [whole, fraction = ''] = text.split('.');
  if (fraction.length > digits) return null;
  const minor = Number(whole + fraction.padEnd(digits, '0'));
  return Number.isSafeInteger(minor) && minor <= 999999999999 ? minor : null;
}

export function sanitizeAmountInput(text: string, currency: string) {
  const [whole, ...parts] = text.replace(/[^0-9.]/g, '').split('.');
  const digits = currencyDecimals(currency);
  return digits && parts.length ? whole + '.' + parts.join('').slice(0, digits) : whole;
}

export function formatMinor(minor: number, currency: string) {
  const amount = fromMinor(minor, currency);
  const digits = Number.isInteger(amount) ? 0 : currencyDecimals(currency);
  return currency.trim().toUpperCase() + ' ' + amount.toLocaleString(getLocale(), {
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  });
}

export function formatReceiptAmount(minor: number, currency: string) {
  const amount = fromMinor(minor, currency);
  const digits = Number.isInteger(amount) ? 0 : currencyDecimals(currency);
  return amount.toLocaleString(getLocale(), {
    numberingSystem: 'latn', useGrouping: true,
    minimumFractionDigits: digits, maximumFractionDigits: digits,
  }) + ' ' + currency.trim().toUpperCase();
}

export function parseCents(value: string | number) {
  return parseAmountInput(String(value), 'EUR');
}

export function groupCosts<T extends { currency: string; costAmount: number; day?: number; cancelled?: boolean; shelved?: boolean }, K extends string>(
  items: T[],
  keyFor: (item: T) => K,
  daysCount?: number
) {
  const groups = new Map<K, { cents: number; items: T[] }>();
  for (const item of items) {
    if (isShelved({ daysCount }, item)) continue;
    const cents = toMinor(item.costAmount, item.currency);
    const key = keyFor(item);
    if (!key || !Number.isSafeInteger(cents) || cents <= 0) continue;
    const group = groups.get(key) ?? { cents: 0, items: [] };
    group.cents += cents;
    group.items.push(item);
    groups.set(key, group);
  }
  return groups;
}
