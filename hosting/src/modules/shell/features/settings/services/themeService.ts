import { THEME_COLORS, resolveTheme, type ThemePreference } from '../models/preferences';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function systemPrefersDark(): boolean {
  return window.matchMedia(DARK_QUERY).matches;
}

export const themeService = {
  /** Escolha explícita vira `data-theme` no <html>; automático deixa o CSS seguir o sistema. */
  apply: (preference: ThemePreference) => {
    const root = document.documentElement;
    if (preference === 'auto') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', preference);
    const color = THEME_COLORS[resolveTheme(preference, systemPrefersDark())];
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  },
  /** Avisa quando o tema do sistema muda; devolve a função para cancelar. */
  onSystemChange: (listener: () => void): (() => void) => {
    const query = window.matchMedia(DARK_QUERY);
    query.addEventListener('change', listener);
    return () => {
      query.removeEventListener('change', listener);
    };
  },
};
