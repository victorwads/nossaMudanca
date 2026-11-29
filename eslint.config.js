import js from '@eslint/js';
import i18nJsx from '@wads.dev/i18n-react-eslint-plugin';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import globals from 'globals';
import tseslint from 'typescript-eslint';

const designSystem = "src/shared/design-system/**";

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'node_modules', 'functions/lib', 'functions/node_modules'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.strict],
    languageOptions: { ecmaVersion: 2023, globals: globals.browser },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
      // Módulos se comunicam somente pela API pública (index.ts, router.tsx, navigation.ts, i18n).
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@/modules/*/features/**'],
              message: 'Importe a API pública do módulo (ex.: @/modules/labels).',
            },
            {
              group: ['@design/*/*', '!@design/tokens/*.css'],
              message: 'Use a superfície pública do grupo do Design System (ex.: @design/buttons).',
            },
          ],
        },
      ],
    },
  },
  {
    // Fronteira visual: tags HTML em JSX ficam somente no Design System.
    files: ['src/**/*.tsx'],
    ignores: [designSystem],
    rules: {
      'no-restricted-syntax': [
        'error',
        {
          selector: 'JSXOpeningElement > JSXIdentifier[name=/^[a-z]/]',
          message: 'Tags HTML ficam no Design System (src/shared/design-system). Use um componente semântico.',
        },
      ],
    },
  },
  {
    // O núcleo compartilhado não depende de produto (exceto a composição do catálogo de i18n).
    files: ['src/shared/**/*.{ts,tsx}'],
    ignores: ['src/shared/i18n/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['@/modules/**', '@/app/**'], message: 'shared não importa módulos de produto.' }] },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/**/i18n/**', 'src/**/*.test.ts'],
    ...i18nJsx.configs['flat/recommended'],
  },
  {
    files: ['src/**/i18n/*.ts'],
    plugins: { 'i18n-jsx': i18nJsx },
    rules: {
      'i18n-jsx/no-restricted-i18n-import': [
        'error',
        { allowedImportPatterns: ['^@/modules/[\\w-]+/(features/[\\w-]+/)?i18n/(base|pt)$', '^@design/i18n/(base|pt)$', '^\\./(base|pt)$'] },
      ],
    },
  },
  {
    files: ['functions/**/*.ts', 'vite.config.ts'],
    languageOptions: { globals: globals.node },
  },
);
