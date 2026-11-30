// Empacota src/index.ts em lib/index.js (CommonJS) com esbuild.
// O pacote do workspace @nossa-mudanca/app-tools é embutido no bundle: o deploy do
// Firebase instala dependências com npm, que não entende o protocolo workspace:.
// Dependências de runtime (package.json) ficam externas.
import { context, build } from 'esbuild';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const external = Object.keys(pkg.dependencies ?? {}).flatMap((name) => [name, name + '/*']);

/** @type {import('esbuild').BuildOptions} */
const options = {
  entryPoints: ['src/index.ts'],
  outfile: 'lib/index.js',
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  sourcemap: true,
  external,
  alias: {
    '@nossa-mudanca/app-tools': '../packages/app-tools/src/index.ts',
    '@nossa-mudanca/planner-core': '../packages/planner-core/src/index.ts',
    '@nossa-mudanca/materials': '../packages/materials/src/index.ts',
  },
  logLevel: 'info',
};

if (process.argv.includes('--watch')) {
  const ctx = await context(options);
  await ctx.watch();
} else {
  await build(options);
}
