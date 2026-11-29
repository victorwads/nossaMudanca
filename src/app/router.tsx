import { createBrowserRouter } from 'react-router';
import { boxesRoutes } from '@/modules/boxes/router';
import { createShellRoutes } from '@/modules/shell/router';
import { truckRoutes } from '@/modules/truck/router';
import { AppShell } from './AppShell';

export const router = createBrowserRouter(
  createShellRoutes(<AppShell />, [...boxesRoutes, ...truckRoutes]),
);
