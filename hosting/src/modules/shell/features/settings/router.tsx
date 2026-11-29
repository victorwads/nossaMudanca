import type { ReactNode } from 'react';
import type { RouteObject } from 'react-router';
import { SETTINGS_PATH } from './paths';
import { SettingsPage } from './screens/Settings.page';

export function createSettingsRoutes(storageContent?: ReactNode): RouteObject[] {
  return [
    { path: SETTINGS_PATH.slice(1), element: <SettingsPage storageContent={storageContent} /> },
  ];
}
