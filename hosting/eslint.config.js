import { readFileSync } from 'node:fs';
import js from '@eslint/js';
import i18nJsx from '@wads.dev/i18n-react-eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';
import architecture from './eslint-rules/index.js';

const i18nConfig = JSON.parse(
  readFileSync(new URL('./i18n-eslint.config.json', import.meta.url), 'utf8'),
);
const tests = ['src/**/*.test.{ts,tsx}'];

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', 'functions/lib', 'functions/node_modules'] },

  // TypeScript estrito com checagem de tipos (src + configs de build).
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      ecmaVersion: 2023,
      globals: globals.browser,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_' },
      ],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-confusing-void-expression': ['error', { ignoreArrowShorthand: true }],
    },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    extends: [js.configs.recommended],
    languageOptions: { ecmaVersion: 2023, sourceType: 'module', globals: globals.node },
  },

  // React: hooks + Fast Refresh (arquivos .tsx exportam apenas componentes).
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended],
    plugins: { 'react-refresh': reactRefresh },
    rules: { 'react-refresh/only-export-components': ['error', { allowConstantExport: true }] },
  },

  // Arquitetura: fronteira visual, fronteiras de import e camadas Page/ViewModel.
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: { 'nossa-mudanca': architecture },
    rules: {
      'nossa-mudanca/design-system-preview-usage': 'error',
      'nossa-mudanca/no-intrinsic-jsx': 'error',
      'nossa-mudanca/import-boundaries': 'error',
      'nossa-mudanca/screen-layers': 'error',
    },
  },

  // i18n: nenhum texto fixo fora dos catálogos.
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/i18n/**', 'src/shared/design-system/preview/**', ...tests],
    plugins: { 'i18n-jsx': i18nJsx },
    rules: { 'i18n-jsx/no-untranslated-string': ['error', i18nConfig.untranslatedStrings] },
  },
  {
    files: ['src/**/i18n/*.ts'],
    plugins: { 'i18n-jsx': i18nJsx },
    rules: { 'i18n-jsx/no-restricted-i18n-import': ['error', i18nConfig.catalogImports] },
  },

  {
    files: tests,
    rules: { '@typescript-eslint/no-non-null-assertion': 'off' },
  },
  {
    files: ['vite.config.ts', 'functions/**/*.ts'],
    languageOptions: { globals: globals.node },
  },
);
