import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { missingPreviewComponents } from './design-system-preview-usage.js';

test('resolves aliases and rejects unrelated JSX names and production usages', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'ds-preview-'));
  try {
    const root = path.join(dir, 'ds');
    mkdirSync(path.join(root, 'buttons'), { recursive: true });
    mkdirSync(path.join(root, 'preview'));
    writeFileSync(
      path.join(dir, 'tsconfig.json'),
      JSON.stringify({ compilerOptions: { jsx: 'preserve' }, include: ['**/*'] }),
    );
    writeFileSync(
      path.join(root, 'buttons/index.tsx'),
      'export function Button() { return null; } export function Other() { return null; }',
    );
    writeFileSync(
      path.join(dir, 'production.tsx'),
      "import { Other } from './ds/buttons'; const x = <Other />;",
    );
    writeFileSync(
      path.join(root, 'preview/example.tsx'),
      "import { Button as Alias } from '../buttons'; function Other() { return null; } const a = <Alias />; const b = <Other />;",
    );
    assert.deepEqual(missingPreviewComponents(root, path.join(dir, 'tsconfig.json')), [
      'buttons/Other',
    ]);
    writeFileSync(
      path.join(root, 'preview/example.tsx'),
      "import * as Buttons from '../buttons'; const a = <Buttons.Button />; const b = <Buttons.Other />;",
    );
    assert.deepEqual(missingPreviewComponents(root, path.join(dir, 'tsconfig.json')), []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
