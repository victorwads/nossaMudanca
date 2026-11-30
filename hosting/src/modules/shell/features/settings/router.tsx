import type { RouteObject } from 'react-router';
import { SETTINGS_PATH } from './paths';
import { SettingsPage, type SettingsPageProps } from './screens/Settings.page';

export function createSettingsRoutes(content: SettingsPageProps): RouteObject[] {
  return [{ path: SETTINGS_PATH.slice(1), element: <SettingsPage {...content} /> }];
}
