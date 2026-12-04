import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Modos:
//  - production: PWA instalable, panel de pruebas DESACTIVADO.
//  - development (npm run dev): panel de pruebas activado.
//  - demo (npm run build:demo): un único HTML autocontenido, con panel de pruebas, sin service worker.
export default defineConfig(({ mode }) => {
  const demo = mode === 'demo';
  return {
    base: './',
    define: { __DEBUG__: JSON.stringify(mode !== 'production') },
    plugins: [
      react(),
      ...(demo
        ? [viteSingleFile()]
        : [
            VitePWA({
              registerType: 'autoUpdate',
              includeAssets: ['icon.svg', 'apple-touch-icon.png'],
              workbox: { globPatterns: ['**/*.{js,css,html,svg,png,glb,woff2,mp3}'] },
              manifest: {
                name: 'Huellitas',
                short_name: 'Huellitas',
                description: 'Pequeñas huellas, grandes responsabilidades',
                lang: 'es',
                display: 'standalone',
                orientation: 'any',
                background_color: '#FBF5E6',
                theme_color: '#9CAF88',
                icons: [
                  { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
                  { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
                  { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
                ],
              },
            }),
          ]),
    ],
    build: { outDir: demo ? 'dist-demo' : 'dist', chunkSizeWarningLimit: 2000 },
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  };
});
