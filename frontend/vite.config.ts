import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      // Next-launch activation: never reloads mid-drawing!
      registerType: 'prompt',
      includeAssets: ['icon.svg', 'robots.txt', 'sitemap.xml'],
      manifest: {
        id: '/',
        name: 'SnugPaint — Kids Colouring',
        short_name: 'SnugPaint',
        description: 'SnugPaint is a 100% free, ad-free, offline-first colouring app for children aged 3–7.',
        categories: ['kids', 'education', 'entertainment'],
        theme_color: '#FFF8F0',
        background_color: '#FFF8F0',
        display: 'standalone',
        orientation: 'any',
        start_url: '/',
        icons: [
          {
            src: '/icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webp,woff2}'],
        navigateFallback: '/index.html',
        navigateFallbackDenylist: [/^\/api\//],
        runtimeCaching: [
          {
            urlPattern: /^\/api\/assets\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'artwork-assets-v1',
              expiration: {
                maxEntries: 500,
                maxAgeSeconds: 60 * 60 * 24 * 365,
              },
            },
          },
        ],
      },
    }),
  ],
  server: {
    proxy: {
      '/api': 'http://127.0.0.1:8080',
    },
  },
  build: {
    target: 'es2020',
    sourcemap: false,
  },
});
