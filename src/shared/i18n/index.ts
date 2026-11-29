import { createTranslationRuntime } from '@wads.dev/i18n-react';
import type { AvailableLangs } from '@wads.dev/i18n-ts';
import type AppTranslation from './base';

export type AppLanguage = 'pt';

export const Langs = {
  pt: {
    name: 'Português',
    short: 'PT',
    locale: 'pt-BR',
    lang: () => import('./pt'),
  },
} satisfies AvailableLangs<AppLanguage, AppTranslation>;

export const { TranslationProvider, useTranslation } = createTranslationRuntime<
  AppLanguage,
  AppTranslation
>({
  availableLangs: Langs,
  defaultLang: 'pt',
});

export type { AppTranslation };
