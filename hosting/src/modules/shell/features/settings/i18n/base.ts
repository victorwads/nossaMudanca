import type { Translation } from '@wads.dev/i18n-ts';

export default interface SettingsTranslation extends Translation {
  title: string;
  subtitle: string;
  appearanceTitle: string;
  appearanceSummary: (theme: string, language: string) => string;
  themeAutoShort: string;
  languageAutoShort: string;
  themeLabel: string;
  themeAuto: string;
  themeLight: string;
  themeDark: string;
  languageLabel: string;
  languageAuto: string;
  storageTitle: string;
  storageSummary: string;
  aiTitle: string;
  aiSummary: string;
  deviceTitle: string;
  measuring: string;
  measureError: string;
  deviceUsage: (used: string, quota: string) => string;
  deviceUsageUnknown: string;
  cachedPhotos: (megabytes: string) => string;
  cachedAudios: (megabytes: string) => string;
  cachedAiModel: (megabytes: string) => string;
  cachedOther: (megabytes: string) => string;
  clearMedia: string;
  confirmClearMedia: string;
  mediaCleared: string;
  clearOffline: string;
  clearOfflineHint: string;
  confirmClearOffline: string;
  clearOfflineFailed: string;
}
