import { useEffect, useState } from 'react';
import type { SelectOption } from '@design/forms';
import { formatMegabytes } from '@/shared/format/bytes';
import { Langs, useTranslation, type AppLanguage } from '@/shared/i18n';
import type { DeviceStorageUsage } from '../models/deviceStorage';
import {
  THEME_PREFERENCES,
  isThemePreference,
  type LanguagePreference,
} from '../models/preferences';
import { deviceStorageService } from '../services/deviceStorageService';
import { preferencesStorage } from '../services/preferencesStorage';
import { themeService } from '../services/themeService';

type DeviceState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; usage: DeviceStorageUsage };

const LANGUAGES = Object.keys(Langs) as AppLanguage[];

function isLanguagePreference(value: string): value is LanguagePreference {
  return value === 'auto' || (LANGUAGES as string[]).includes(value);
}

export function useSettingsViewModel() {
  const {
    scoped: t,
    current,
    setLanguage,
  } = useTranslation((translation) => translation.shell.settings);
  const [theme, setTheme] = useState(preferencesStorage.getTheme);
  const [language, setLanguagePreference] = useState(preferencesStorage.getLanguage);
  const [device, setDevice] = useState<DeviceState>({ status: 'loading' });
  const [measureToken, setMeasureToken] = useState(0);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    deviceStorageService.measure().then(
      (usage) => {
        if (active) setDevice({ status: 'ready', usage });
      },
      () => {
        if (active) setDevice({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [measureToken]);

  const mb = (bytes: number) => formatMegabytes(bytes, current.locale);
  const themeLabels = { auto: t.themeAuto, light: t.themeLight, dark: t.themeDark };
  const themeOptions: SelectOption[] = THEME_PREFERENCES.map((value) => ({
    value,
    label: themeLabels[value],
  }));
  const languageOptions: SelectOption[] = [
    { value: 'auto', label: t.languageAuto },
    ...LANGUAGES.map((value) => ({ value, label: Langs[value].name })),
  ];

  const usage = device.status === 'ready' ? device.usage : null;
  const deviceLines = usage
    ? [
        usage.usage !== null && usage.quota !== null
          ? t.deviceUsage(mb(usage.usage), mb(usage.quota))
          : t.deviceUsageUnknown,
        t.cachedPhotos(mb(usage.photos)),
        t.cachedAudios(mb(usage.audios)),
        ...(usage.aiModel > 0 ? [t.cachedAiModel(mb(usage.aiModel))] : []),
        t.cachedOther(mb(usage.other)),
      ]
    : [];

  async function clearMedia() {
    if (!window.confirm(t.confirmClearMedia)) return;
    setBusy(true);
    setFeedback(null);
    try {
      await deviceStorageService.clearMediaCaches();
      setFeedback(t.mediaCleared);
    } finally {
      setBusy(false);
      setDevice({ status: 'loading' });
      setMeasureToken((value) => value + 1);
    }
  }

  async function clearOffline() {
    if (!window.confirm(t.confirmClearOffline)) return;
    setBusy(true);
    const cleared = await deviceStorageService.clearOfflineData();
    if (!cleared) window.alert(t.clearOfflineFailed);
    deviceStorageService.reload();
  }

  const languageLabel = language === 'auto' ? t.languageAutoShort : Langs[language].name;
  const themeSummary = theme === 'auto' ? t.themeAutoShort : themeLabels[theme];

  return {
    t,
    appearanceSummary: t.appearanceSummary(themeSummary, languageLabel),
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
    measuring: device.status === 'loading',
    measureFailed: device.status === 'error',
    deviceLines,
    busy,
    feedback,
    clearMedia: () => void clearMedia(),
    clearOffline: () => void clearOffline(),
  };
}
