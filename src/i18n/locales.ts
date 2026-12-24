export const LOCALES = [
  { code: 'zh-CN', name: '简体中文' },
  { code: 'zh-Hant', name: '繁體中文' },
  { code: 'en', name: 'English' },
  { code: 'ms', name: 'Bahasa Melayu' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
  { code: 'th', name: 'ไทย' },
] as const;

export type Locale = typeof LOCALES[number]['code'];
export const DEFAULT_LOCALE = 'zh-CN';

export function resolveLocale(saved: string | null | undefined, navigatorLanguages: readonly string[]): Locale {
  const selected = LOCALES.find(({ code }) => code === saved);
  if (selected) return selected.code;
  for (const tag of navigatorLanguages) {
    const [language, variant] = tag.toLowerCase().split('-');
    if (language === 'zh') return ['tw', 'hk', 'mo', 'hant'].includes(variant) ? 'zh-Hant' : 'zh-CN';
    const match = LOCALES.find(({ code }) => code === language);
    if (match) return match.code;
  }
  return DEFAULT_LOCALE;
}

const storageKey = 'friplan_lang';
function initialLocale() {
  if (typeof window === 'undefined') return DEFAULT_LOCALE;
  let saved = null;
  try { saved = localStorage.getItem(storageKey); } catch { /* Storage may be disabled. */ }
  return resolveLocale(saved, navigator.languages);
}

let activeLocale = initialLocale();
export function getLocale() {
  return activeLocale;
}

export function saveLocale(locale: Locale) {
  activeLocale = locale;
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(storageKey, locale); } catch { /* Keep the in-memory preference. */ }
}
