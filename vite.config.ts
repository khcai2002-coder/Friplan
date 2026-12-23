import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import {defineConfig} from 'vite';
import {buildVersion} from './src/utils/buildVersion.ts';

const version = buildVersion(process.env.VITE_BUILD_SHA);

export default defineConfig({
  define: { __BUILD_SHA__: JSON.stringify(version.short) },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: 'build-version',
      apply: 'build',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(version) });
      },
    },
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
