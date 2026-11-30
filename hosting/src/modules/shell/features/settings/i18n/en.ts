import type SettingsTranslation from './base';

const en: SettingsTranslation = {
  title: 'Settings',
  subtitle: 'Appearance, storage and AI.',
  appearanceTitle: 'Appearance',
  appearanceSummary: (theme, language) => `${theme} · ${language}`,
  themeAutoShort: 'Automatic theme',
  languageAutoShort: 'Automatic language',
  themeLabel: 'Theme',
  themeAuto: 'Automatic (follows the system)',
  themeLight: 'Light',
  themeDark: 'Dark',
  languageLabel: 'App language',
  languageAuto: 'Automatic (follows the system)',
  storageTitle: 'Storage',
  storageSummary: 'Cloud, this device and AI model.',
  aiTitle: 'AI',
  aiSummary: 'AI services, smart search and usage.',
  deviceTitle: 'On this device',
  measuring: 'Calculating…',
  measureError: 'Could not measure the storage on this device.',
  deviceUsage: (used, quota) => `${used} MB used of ${quota} MB available`,
  deviceUsageUnknown: 'The browser does not report the used space.',
  cachedPhotos: (megabytes) => `Cached photos: ${megabytes} MB`,
  cachedAudios: (megabytes) => `Cached audio: ${megabytes} MB`,
  cachedAiModel: (megabytes) => `AI model (smart search): ${megabytes} MB`,
  cachedOther: (megabytes) => `App and other files: ${megabytes} MB`,
  clearMedia: 'Clear local photo and audio cache',
  confirmClearMedia:
    'Delete the photos and audio stored on this device? They will be downloaded again when opened.',
  mediaCleared: 'Photo and audio cache cleared.',
  clearOffline: 'Clear offline data',
  clearOfflineHint:
    'Deletes the local copy of your boxes and reloads the app. Changes not yet synced may be lost.',
  confirmClearOffline:
    'Delete the offline data on this device and reload the app? Changes made offline and not yet synced will be lost.',
  clearOfflineFailed:
    'Could not clear the offline data. Close the other app tabs and try again. The app will reload.',
};

export default en;
