import path from 'node:path';
import { missingPreviewComponents } from './design-system-preview-usage.js';

const missing = missingPreviewComponents(
  path.resolve('src/shared/design-system'),
  path.resolve('tsconfig.app.json'),
);
for (const name of missing) process.stdout.write(`${name}\n`);
process.stdout.write(`${missing.length} missing\n`);
