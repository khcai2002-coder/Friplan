import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_LOCALE, getLocale, saveLocale, type Locale } from './locales';
import { createTranslator, loadDictionary, setActiveTranslator, type Dictionary } from './translate';

export { getLocale } from './locales';

type I18n = { t: ReturnType<typeof createTranslator>; locale: Locale; ready: boolean; setLocale: (locale: Locale) => void };
const Context = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, select] = useState(getLocale);
  const [loaded, setLoaded] = useState<{ locale: Locale; dictionary: Dictionary }>();
  useLayoutEffect(() => { document.documentElement.lang = locale; }, [locale]);
  useEffect(() => {
    if (locale === DEFAULT_LOCALE) return;
    let current = true;
    loadDictionary(locale).then(dictionary => {
      if (current) setLoaded({ locale, dictionary });
    }).catch(() => { /* Use Chinese if the language chunk is unavailable offline. */ });
    return () => { current = false; };
  }, [locale]);

  function setLocale(next: Locale) {
    saveLocale(next);
    select(next);
  }
  const ready = locale === DEFAULT_LOCALE || loaded?.locale === locale;
  const dictionary = loaded?.locale === locale ? loaded.dictionary : undefined;
  const t = useMemo(() => createTranslator(dictionary ?? {}), [dictionary]);
  setActiveTranslator(t);
  useLayoutEffect(() => { setActiveTranslator(t); }, [t]);
  return <Context.Provider value={{ t, locale, ready, setLocale }}>{children}</Context.Provider>;
}

export function useT() {
  const value = useContext(Context);
  if (!value) throw new Error('useT requires I18nProvider');
  return value;
}
