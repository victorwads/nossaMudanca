import type SettingsTranslation from './base';

const en: SettingsTranslation = {
  title: 'Settings',
  subtitle: 'Appearance, storage and AI.',
  appearanceTitle: 'Appearance',
  themeLabel: 'Theme',
  themeAuto: 'Automatic (follows the system)',
  themeLight: 'Light',
  themeDark: 'Dark',
  languageLabel: 'App language',
  languageAuto: 'Automatic (follows the system)',
  updateTitle: 'App updates',
  appBuild: (version) => `Current version: ${version}`,
  checkForUpdates: 'Check for updates',
  updateNow: 'Update now',
  updatesUnavailable: 'You can’t check for updates here.',
  updatesChecking: 'Checking for updates…',
  updatesCurrent: 'You’re already on the latest version.',
  updatesAvailable: 'A new version is available. Updating will reload this page.',
  updatesOffline: 'You’re offline. Connect to the internet to check for updates.',
  updatesError: 'Could not check for updates. Try again.',
  updatesApplying: 'Updating…',
  updatesApplyError: 'Could not update. Try again.',
  storageTitle: 'Storage',
  aiTitle: 'AI',
  deviceTitle: 'Total browser storage',
  mediaCacheTitle: 'Photos and audio on this device',
  offlineDataTitle: 'Offline data',
  megabytes: (value) => `${value} MB`,
  measuring: 'Measuring local cache…',
  measureError: 'Could not measure the local cache. You can still try clearing it.',
  deviceUsage: (used, quota) => `${used} MB used of ${quota} MB available`,
  deviceUsageUnknown: 'The browser does not report the used space.',
  cachedPhotos: 'Photo copies',
  cachedAudios: 'Audio copies',
  cachedAiModel: (megabytes) => `AI model (smart search): ${megabytes} MB`,
  cachedOther: (megabytes) => `App and other files: ${megabytes} MB`,
  clearMedia: 'Clear media cache',
  confirmClearMedia:
    'Clear local copies of photos and audio? Files in the move and pending uploads will not be deleted. Copies will download again when you open the media online.',
  mediaCleared: 'Photo and audio cache cleared.',
  mediaCacheHint:
    'Local copies save downloads. Clearing the cache frees space without deleting files in the move or pending uploads.',
  clearMediaFailed: 'Could not clear local copies. Please try again.',
  clearOffline: 'Clear offline data',
  clearOfflineHint:
    'Deletes the local copy of your boxes and reloads the app. Changes not yet synced may be lost.',
  confirmClearOffline:
    'Delete the offline data on this device and reload the app? Changes made offline and not yet synced will be lost.',
  clearOfflineFailed:
    'Could not clear the offline data. Close the other app tabs and try again. The app will reload.',
};

export default en;
