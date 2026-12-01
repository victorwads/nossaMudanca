import type { Translation } from '@wads.dev/i18n-ts';

export default interface SettingsTranslation extends Translation {
  title: string;
  subtitle: string;
  appearanceTitle: string;
  themeLabel: string;
  themeAuto: string;
  themeLight: string;
  themeDark: string;
  languageLabel: string;
  languageAuto: string;
  storageTitle: string;
  aiTitle: string;
  deviceTitle: string;
  mediaCacheTitle: string;
  offlineDataTitle: string;
  megabytes: (value: string) => string;
  measuring: string;
  measureError: string;
  deviceUsage: (used: string, quota: string) => string;
  deviceUsageUnknown: string;
  cachedPhotos: string;
  cachedAudios: string;
  cachedAiModel: (megabytes: string) => string;
  cachedOther: (megabytes: string) => string;
  clearMedia: string;
  confirmClearMedia: string;
  mediaCleared: string;
  mediaCacheHint: string;
  clearMediaFailed: string;
  clearOffline: string;
  clearOfflineHint: string;
  confirmClearOffline: string;
  clearOfflineFailed: string;
}
