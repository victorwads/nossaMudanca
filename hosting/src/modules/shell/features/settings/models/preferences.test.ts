import { describe, expect, it } from 'vitest';
import { isThemePreference, resolveTheme } from './preferences';

describe('preferências de tema', () => {
  it('automático segue o sistema; escolha explícita prevalece', () => {
    expect(resolveTheme('auto', true)).toBe('dark');
    expect(resolveTheme('auto', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
  it('valida o valor salvo', () => {
    expect(isThemePreference('dark')).toBe(true);
    expect(isThemePreference('sepia')).toBe(false);
    expect(isThemePreference(null)).toBe(false);
  });
});
