import { createBrowserRouter } from 'react-router';
import { apartmentRoutes } from '@/modules/apartment/router';
import { MediaUsageCard, PendingUploadsCard } from '@/modules/boxes';
import { boxesRoutes } from '@/modules/boxes/router';
import { RequireMove } from '@/modules/moves';
import { movesRoutes } from '@/modules/moves/router';
import { createShellRoutes } from '@/modules/shell/router';
import { truckRoutes } from '@/modules/truck/router';
import { AppShell } from './AppShell';

export const router = createBrowserRouter(
  createShellRoutes({
    layout: <AppShell />,
    guard: <RequireMove />,
    routes: [...boxesRoutes, ...apartmentRoutes, ...movesRoutes, ...truckRoutes],
    settingsContent: (
      <>
        <PendingUploadsCard />
        <MediaUsageCard />
      </>
    ),
  }),
);
