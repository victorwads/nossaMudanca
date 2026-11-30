export const SETTINGS_PATH = '/settings';

export const SETTINGS_TABS = ['appearance', 'storage', 'ai'] as const;

export const settingsPaths = {
  appearance: `${SETTINGS_PATH}/appearance`,
  storage: `${SETTINGS_PATH}/storage`,
  ai: `${SETTINGS_PATH}/ai`,
} as const;
