import type { RouteObject } from 'react-router';
import { MoveSettingsPage } from './screens/MoveSettings.page';

export const membershipRoutes: RouteObject[] = [{ path: 'mudanca', element: <MoveSettingsPage /> }];
