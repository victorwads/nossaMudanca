import type { RouteObject } from 'react-router';
import { membershipPaths } from './paths';
import { MoveSettingsPage } from './screens/MoveSettings.page';
import { NewMovePage } from './screens/NewMove.page';

export const membershipRoutes: RouteObject[] = [
  { path: membershipPaths.settings.slice(1), element: <MoveSettingsPage /> },
  { path: membershipPaths.newMove.slice(1), element: <NewMovePage /> },
];
