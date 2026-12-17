import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { AuthProvider, useAuth } from './firebase/AuthProvider';
import '@fontsource/caveat/latin-700.css';
import '@fontsource/jetbrains-mono/latin-400.css';
import '@fontsource/jetbrains-mono/latin-500.css';
import '@fontsource/jetbrains-mono/latin-600.css';
import '@fontsource/long-cang/chinese-simplified-400.css';
import '@fontsource/long-cang/latin-400.css';
import '@fontsource/noto-sans-sc/chinese-simplified-400.css';
import '@fontsource/noto-sans-sc/latin-400.css';
import '@fontsource/noto-sans-sc/chinese-simplified-500.css';
import '@fontsource/noto-sans-sc/latin-500.css';
import '@fontsource/noto-sans-sc/chinese-simplified-600.css';
import '@fontsource/noto-sans-sc/latin-600.css';
import '@fontsource/noto-sans-sc/chinese-simplified-700.css';
import '@fontsource/noto-sans-sc/latin-700.css';
import '@fontsource/noto-serif-sc/chinese-simplified-600.css';
import '@fontsource/noto-serif-sc/latin-600.css';
import '@fontsource/noto-serif-sc/chinese-simplified-700.css';
import '@fontsource/noto-serif-sc/latin-700.css';
import '@fontsource/zen-kurenaido/latin-400.css';
import './index.css';

function Session() {
  const { user, loading } = useAuth();
  if (loading) return <main className="p-8 text-center">正在检查登录状态…</main>;
  return <App key={user?.uid} />;
}

createRoot(document.getElementById('root')!).render(<AuthProvider><Session /></AuthProvider>);
