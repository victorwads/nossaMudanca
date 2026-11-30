import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const folder = mkdtempSync(join(tmpdir(), 'home-export-test-'));
const bundle = join(folder, 'privateProject.test.mjs');
const cli = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const options = { stdio: 'inherit' } as const;
try {
  execFileSync(cli('../../../appinterface/node_modules/.bin/esbuild'), [cli('./privateProject.test.ts'), '--bundle', '--platform=node', '--format=esm', `--outfile=${bundle}`], options);
  execFileSync(process.execPath, ['--test', bundle], options);
} finally {
  rmSync(folder, { recursive: true, force: true });
}
