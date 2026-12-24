import { listCurrencies } from './currencies.ts';
import { splitDestination } from './tripTicketMeta.ts';

const storageKey = 'friplan_last_currency';

export function resolveDefaultCurrency(destination: string, lastUsed: string | null) {
  const currencies = listCurrencies();
  if (lastUsed && /^[A-Z]{3}$/.test(lastUsed) && currencies.some(c => c.code === lastUsed)) {
    return lastUsed;
  }
  const { country } = splitDestination(destination);
  return (country && currencies.find(c => c.aliases.includes(country))?.code) || 'MYR';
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
