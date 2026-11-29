import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@nossa-mudanca/app-tools': fileURLToPath(new URL('../packages/app-tools/src/index.ts', import.meta.url)),
      '@nossa-mudanca/planner-core': fileURLToPath(new URL('../packages/planner-core/src/index.ts', import.meta.url)),
    },
  },
  test: { include: ['src/**/*.test.ts'], testTimeout: 20000 },
});
