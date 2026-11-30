import { useTranslation } from '@/shared/i18n';
import { SETTINGS_TABS, settingsPaths } from '../paths';

export function useSettingsViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.shell.settings);
  const labels = { appearance: t.appearanceTitle, storage: t.storageTitle, ai: t.aiTitle };
  const tabs = SETTINGS_TABS.map((id) => ({ id, label: labels[id], to: settingsPaths[id] }));
  return { t, tabs };
}
