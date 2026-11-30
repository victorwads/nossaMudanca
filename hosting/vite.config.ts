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
        // Só o download de arquivos do Storage é cacheado; Firestore, Auth, uploads (POST) e
        // demais googleapis vão direto para a rede.
        runtimeCaching: [
          {
            // Conteúdo (alt=media) de fotos e áudios: imutável, cada upload tem caminho novo.
            // O bucket envia CORS, então guardamos só respostas completas (200, não opacas).
            urlPattern: ({ url }) =>
              url.origin === 'https://firebasestorage.googleapis.com' &&
              url.pathname.startsWith('/v0/b/nossamudanca.firebasestorage.app/o/') &&
              url.searchParams.get('alt') === 'media',
            method: 'GET',
            handler: 'CacheFirst',
            options: {
              cacheName: 'storage-media',
              expiration: {
                maxEntries: 500,
                maxAgeSeconds: 60 * 24 * 60 * 60,
                purgeOnQuotaError: true,
              },
              cacheableResponse: { statuses: [200] },
              // Com o arquivo inteiro em cache, pedidos com Range (áudio) recebem o trecho (206).
              rangeRequests: true,
              plugins: [
                {
                  // <img>/<audio> pedem no-cors e o áudio pede Range: na rede, baixa o arquivo
                  // inteiro via CORS, sem Range, para popular o cache com a resposta completa.
                  requestWillFetch: ({ request }) =>
                    Promise.resolve(
                      new Request(request.url, { mode: 'cors', credentials: 'omit' }),
                    ),
                },
              ],
            },
          },
          {
            // Metadados (getDownloadURL): rede primeiro, cache para abrir offline.
            urlPattern: ({ url }) =>
              url.origin === 'https://firebasestorage.googleapis.com' &&
              url.pathname.startsWith('/v0/b/nossamudanca.firebasestorage.app/o/') &&
              !url.searchParams.has('alt') &&
              !url.searchParams.has('name'),
            method: 'GET',
            handler: 'NetworkFirst',
            options: {
              cacheName: 'storage-metadata',
              networkTimeoutSeconds: 4,
              expiration: { maxEntries: 1000, maxAgeSeconds: 60 * 24 * 60 * 60 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  // Worker do modelo de embeddings (transformers.js) usa import dinâmico: precisa de ES module.
  worker: { format: 'es' },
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
