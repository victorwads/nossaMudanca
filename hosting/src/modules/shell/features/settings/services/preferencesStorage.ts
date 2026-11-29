import { Langs, type AppLanguage } from '@/shared/i18n';
import {
  isThemePreference,
  type LanguagePreference,
  type ThemePreference,
} from '../models/preferences';

/** Chaves também lidas pelo script inline do index.html (tema antes do React). */
const THEME_KEY = 'nossaMudanca.theme';
const LANGUAGE_KEY = 'nossaMudanca.language';

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string) {
  try {
    if (value === 'auto') window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Armazenamento indisponível: a escolha vale só nesta sessão.
  }
}

function isLanguage(value: string | null): value is AppLanguage {
  return value !== null && Object.hasOwn(Langs, value);
}

export const preferencesStorage = {
  getTheme: (): ThemePreference => {
    const value = read(THEME_KEY);
    return isThemePreference(value) ? value : 'auto';
  },
  setTheme: (preference: ThemePreference) => {
    write(THEME_KEY, preference);
  },
  getLanguage: (): LanguagePreference => {
    const value = read(LANGUAGE_KEY);
    return isLanguage(value) ? value : 'auto';
  },
  setLanguage: (preference: LanguagePreference) => {
    write(LANGUAGE_KEY, preference);
  },
};
