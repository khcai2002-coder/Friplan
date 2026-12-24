import zh from './dict/zh-CN.ts';
import type { Locale } from './locales.ts';

type Key = keyof typeof zh;
export type Dictionary = Partial<typeof zh>;

const loaders = {
  'zh-Hant': () => import('./dict/zh-Hant.ts'),
  en: () => import('./dict/en.ts'),
  ms: () => import('./dict/ms.ts'),
  ja: () => import('./dict/ja.ts'),
  ko: () => import('./dict/ko.ts'),
  th: () => import('./dict/th.ts'),
};

export async function loadDictionary(locale: Locale): Promise<Dictionary> {
  return locale === 'zh-CN' ? zh : (await loaders[locale]()).default;
}

export function createTranslator(dictionary: Dictionary) {
  return (key: Key, params?: Record<string, string | number>) =>
    (dictionary[key] ?? zh[key]).replace(/\{(\w+)\}/g, (token, name) =>
      params && Object.hasOwn(params, name) ? String(params[name]) : token);
}

export function missingKeys(dictionary: Dictionary) {
  return (Object.keys(zh) as Key[]).filter(key => dictionary[key] === undefined);
}
