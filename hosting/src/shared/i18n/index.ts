import { createTranslationRuntime } from '@wads.dev/i18n-react';
import type { AvailableLangs } from '@wads.dev/i18n-ts';
import type AppTranslation from './base';

export type AppLanguage = 'pt' | 'en';

export const Langs = {
  pt: {
    name: 'Português',
    short: 'PT',
    locale: 'pt-BR',
    lang: () => import('./pt'),
  },
  en: {
    name: 'English',
    short: 'EN',
    locale: 'en-US',
    lang: () => import('./en'),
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
