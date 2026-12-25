import { lazy, Suspense } from 'react';
import { isRealMode } from './firebase/config';
import {createRoot} from 'react-dom/client';
import { I18nProvider, useT } from './i18n';
import { TestSiteBanner } from './components/TestSiteBanner';
import App from './App.tsx';
import { AuthProvider, useAuth } from './firebase/AuthProvider';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/jetbrains-mono/latin-700.css';
import '@fontsource/noto-sans-sc/400.css';
import '@fontsource/noto-sans-sc/500.css';
import '@fontsource/noto-sans-sc/600.css';
import '@fontsource/noto-sans-sc/700.css';
import '@fontsource/noto-serif-sc/600.css';
import '@fontsource/noto-serif-sc/700.css';
import './index.css';

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    const scope = import.meta.env.BASE_URL;
    const workers = navigator.serviceWorker;
    const firstLoad = !workers.controller;
    try {
      await workers.register(scope + 'sw.js', { scope, type: 'module' });
      if (firstLoad) {
        const { active } = await workers.ready;
        const base = new URL(scope, location.href).href;
        const urls = performance.getEntriesByType('resource').map(entry => entry.name)
          .filter(url => url.startsWith(base + 'assets/') || url === base + 'map-style/paper.json');
        active?.postMessage({ type: 'first-load', urls: [...new Set(urls)] });
      }
    } catch (error) {
      console.warn('Offline registration failed', error);
    }
  });
}

function LoadingScreen() {
  const { t } = useT();
  return <main className="p-8 text-center">{t('app.checkingSession')}</main>;
}

const SignedInApp = lazy(async () => {
  const data = await import('./firebase/data');
  return { default: () => <App data={data} /> };
});

function Session() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  return user ? <SignedInApp key={user.uid} /> : <App />;
}

const RealSession = lazy(async () => {
  const sdk = await import('./firebase/authClient');
  return { default: () => <AuthProvider sdk={sdk}><Session /></AuthProvider> };
});

createRoot(document.getElementById('root')!).render(
  <I18nProvider>
    <TestSiteBanner />
    <Suspense fallback={<LoadingScreen />}>
      {isRealMode ? <RealSession /> : <AuthProvider><App /></AuthProvider>}
    </Suspense>
  </I18nProvider>
);
