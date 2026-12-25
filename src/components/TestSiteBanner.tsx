import { useLayoutEffect } from 'react';
import { useT } from '../i18n';
import { testBannerHost, testBannerUrl } from '../utils/testBanner';

export function TestSiteBanner() {
  const { t } = useT();
  const url = testBannerUrl(import.meta.env.VITE_TEST_BANNER_URL);

  useLayoutEffect(() => {
    if (!url) return;
    const root = document.documentElement;
    root.style.setProperty('--test-banner-h', '2.75rem');
    root.classList.add('has-test-banner');
    return () => {
      root.style.removeProperty('--test-banner-h');
      root.classList.remove('has-test-banner');
    };
  }, [url]);

  if (!url) return null;

  const host = testBannerHost(url);
  return (
    <a
      href={url}
      rel="noopener"
      className="fixed top-0 inset-x-0 z-40 flex h-[var(--test-banner-h)] w-full items-center justify-center overflow-hidden border-b border-espresso/25 bg-kraft px-3 py-0.5 text-espresso no-underline hover:underline underline-offset-2"
    >
      <span className="line-clamp-2 min-w-0 text-center text-xs font-medium leading-[1.35] break-words">
        {t('testSite.banner', { host })}
      </span>
    </a>
  );
}
