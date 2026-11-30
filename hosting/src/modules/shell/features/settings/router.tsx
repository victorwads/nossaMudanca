import type { ReactNode } from 'react';
import type { RouteObject } from 'react-router';
import { ReplacePath } from '@/shared/navigation/ReplacePath';
import { SETTINGS_PATH, settingsPaths } from './paths';
import { AppearancePage } from './screens/Appearance.page';
import { SettingsPage } from './screens/Settings.page';
import { StoragePage } from './screens/Storage.page';

interface SettingsContent {
  storageContent?: ReactNode;
  aiContent?: ReactNode;
}

export function createSettingsRoutes({
  storageContent,
  aiContent,
}: SettingsContent): RouteObject[] {
  return [
    {
      path: SETTINGS_PATH,
      element: <SettingsPage />,
      children: [
        { index: true, element: <ReplacePath to={settingsPaths.appearance} /> },
        { path: settingsPaths.appearance, element: <AppearancePage /> },
        { path: settingsPaths.storage, element: <StoragePage>{storageContent}</StoragePage> },
        { path: settingsPaths.ai, element: aiContent },
      ],
    },
  ];
}
