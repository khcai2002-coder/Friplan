import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import {defineConfig} from 'vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'fontsource-woff2-only',
      enforce: 'pre',
      transform(css, id) {
        if (!id.includes('/@fontsource/') || !id.endsWith('.css')) return;
        return css.replace(/,\s*url\([^)]+\.woff\) format\('woff'\)/g, '');
      },
    },
  ],
  build: { assetsInlineLimit: file => file.endsWith('.woff2') ? false : undefined },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
});
