import { execFileSync } from 'node:child_process';
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import { matchLegacyPath } from './src/app/legacyPaths.ts';

/** Rotas servidas pelas Functions (MCP/OAuth) e pelo Firebase Auth: nunca cair no app shell. */
const SERVER_ROUTES = [
  /^\/mcp(?:[/?]|$)/,
  /^\/\.well-known\//,
  /^\/(?:authorize|token|register|revoke)(?:[/?]|$)/,
  /^\/__\//,
];

const APP_ENTRY = '/';
const APP_SHELL = '/index.html';

const legacyRedirectPlugin: Plugin = {
  name: 'legacy-route-redirects',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (!req.url || !['GET', 'HEAD'].includes(req.method ?? '')) {
        next();
        return;
      }
      const url = new URL(req.url, 'http://localhost');
      const target = matchLegacyPath(url.pathname);
      if (!target) {
        next();
        return;
      }
      res.writeHead(target.type, { Location: target.pathname + url.search });
      res.end();
    });
  },
};

function appVersion(): string {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: fileURLToPath(new URL('.', import.meta.url)),
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export default defineConfig({
  define: { __APP_VERSION__: JSON.stringify(appVersion()) },
  plugins: [
    legacyRedirectPlugin,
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
        description: 'Organize caixas, planta e transporte da sua mudança.',
        lang: 'pt-BR',
        start_url: APP_ENTRY,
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
        // Mantém o shell disponível para links antigos quando a PWA estiver offline.
        navigateFallback: APP_SHELL,
        navigateFallbackDenylist: SERVER_ROUTES,
        cleanupOutdatedCaches: true,
        // Mídia vive no provedor do app; o service worker nunca intercepta Storage/Auth.
      },
    }),
  ],
  server: { port: 2300, strictPort: true },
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
