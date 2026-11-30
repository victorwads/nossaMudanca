import { useState } from 'react';
import type { SelectOption } from '@design/forms';
import { Langs, useTranslation, type AppLanguage } from '@/shared/i18n';
import {
  THEME_PREFERENCES,
  isThemePreference,
  type LanguagePreference,
} from '../models/preferences';
import { preferencesStorage } from '../services/preferencesStorage';
import { themeService } from '../services/themeService';

const LANGUAGES = Object.keys(Langs) as AppLanguage[];

function isLanguagePreference(value: string): value is LanguagePreference {
  return value === 'auto' || (LANGUAGES as string[]).includes(value);
}

export function useAppearanceViewModel() {
  const { scoped: t, setLanguage } = useTranslation((translation) => translation.shell.settings);
  const [theme, setTheme] = useState(preferencesStorage.getTheme);
  const [language, setLanguagePreference] = useState(preferencesStorage.getLanguage);

  const themeLabels = { auto: t.themeAuto, light: t.themeLight, dark: t.themeDark };
  const themeOptions: SelectOption[] = THEME_PREFERENCES.map((value) => ({
    value,
    label: themeLabels[value],
  }));
  const languageOptions: SelectOption[] = [
    { value: 'auto', label: t.languageAuto },
    ...LANGUAGES.map((value) => ({ value, label: Langs[value].name })),
  ];

  return {
    t,
    theme,
    themeOptions,
    changeTheme: (value: string) => {
      if (!isThemePreference(value)) return;
      setTheme(value);
      preferencesStorage.setTheme(value);
      themeService.apply(value);
    },
    language,
    languageOptions,
    changeLanguage: (value: string) => {
      if (!isLanguagePreference(value)) return;
      setLanguagePreference(value);
      preferencesStorage.setLanguage(value);
      setLanguage(value === 'auto' ? undefined : value, true);
    },
  };
}
