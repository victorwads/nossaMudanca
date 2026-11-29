import type { RouteObject } from 'react-router';
import { MoveSettingsPage } from './screens/MoveSettings.page';
import { NewMovePage } from './screens/NewMove.page';

export const membershipRoutes: RouteObject[] = [
  { path: 'mudanca', element: <MoveSettingsPage /> },
  { path: 'mudanca/nova', element: <NewMovePage /> },
];
