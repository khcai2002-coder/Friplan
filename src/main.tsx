import { lazy, Suspense } from 'react';
import { isRealMode } from './firebase/config';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider, useAuth } from './firebase/AuthProvider';
import '@fontsource/caveat/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/long-cang/400.css';
import '@fontsource/noto-sans-sc/400.css';
import '@fontsource/noto-sans-sc/500.css';
import '@fontsource/noto-sans-sc/600.css';
import '@fontsource/noto-sans-sc/700.css';
import '@fontsource/noto-serif-sc/600.css';
import '@fontsource/noto-serif-sc/700.css';
import '@fontsource/zen-kurenaido/latin-400.css';
import './index.css';

const loadingScreen = <main className="p-8 text-center">正在检查登录状态…</main>;

const SignedInApp = lazy(async () => {
  const data = await import('./firebase/data');
  return { default: () => <App data={data} /> };
});

function Session() {
  const { user, loading } = useAuth();
  if (loading) return loadingScreen;
  return user ? <SignedInApp key={user.uid} /> : <App />;
}

const RealSession = lazy(async () => {
  const sdk = await import('./firebase/authClient');
  return { default: () => <AuthProvider sdk={sdk}><Session /></AuthProvider> };
});

createRoot(document.getElementById('root')!).render(
  <Suspense fallback={loadingScreen}>
    {isRealMode ? <RealSession /> : <AuthProvider><App /></AuthProvider>}
  </Suspense>
);
