import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

/** Rotas servidas pelas Functions (MCP/OAuth) e pelo Firebase Auth: nunca cair no app shell. */
const SERVER_ROUTES = [
  /^\/mcp(?:[/?]|$)/,
  /^\/\.well-known\//,
  /^\/(?:authorize|token|register|revoke)(?:[/?]|$)/,
  /^\/__\//,
];

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      // Nova versão fica esperando e o app oferece recarregar (UpdateBanner), sem reload surpresa.
      registerType: 'prompt',
      injectRegister: null,
      includeAssets: ['favicon.svg', 'icon.svg', 'apple-touch-icon.png'],
      manifest: {
        id: '/',
        name: 'Nossa Mudança',
        short_name: 'Mudança',
        description: 'Organize caixas, planta e caminhão da sua mudança.',
        lang: 'pt-BR',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: '#1f6f5c',
        background_color: '#f5f7f6',
        icons: [
          { src: '/pwa-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: '/pwa-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: '/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: '/index.html',
        navigateFallbackDenylist: SERVER_ROUTES,
        cleanupOutdatedCaches: true,
        // Sem runtimeCaching: Firestore, Storage, Auth e googleapis vão direto para a rede.
        runtimeCaching: [],
      },
    }),
  ],
  resolve: {
    alias: {
      '@design': fileURLToPath(new URL('./src/shared/design-system', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
