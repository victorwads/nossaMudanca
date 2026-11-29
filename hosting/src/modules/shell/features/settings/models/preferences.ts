import type { AppLanguage } from '@/shared/i18n';

export type ThemePreference = 'light' | 'dark' | 'auto';
export type ResolvedTheme = 'light' | 'dark';
export type LanguagePreference = AppLanguage | 'auto';

export const THEME_PREFERENCES: readonly ThemePreference[] = ['auto', 'light', 'dark'];

/** Cor da barra do sistema (meta theme-color) por tema; igual ao script inline do index.html. */
export const THEME_COLORS: Record<ResolvedTheme, string> = { light: '#1f6f5c', dark: '#18201d' };

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'light' || value === 'dark' || value === 'auto';
}

export function resolveTheme(preference: ThemePreference, systemDark: boolean): ResolvedTheme {
  if (preference === 'auto') return systemDark ? 'dark' : 'light';
  return preference;
}
