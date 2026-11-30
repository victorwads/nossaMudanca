import { createBrowserRouter } from 'react-router';
import { apartmentRoutes } from '@/modules/apartment/router';
import { AiSettingsPanel, AiStorageCard } from '@/modules/assistant';
import { assistantRoutes } from '@/modules/assistant/router';
import { MediaUsageCard, PendingUploadsCard } from '@/modules/boxes';
import { boxesRoutes } from '@/modules/boxes/router';
import { RequireMove } from '@/modules/moves';
import { movesRoutes } from '@/modules/moves/router';
import { createShellRoutes } from '@/modules/shell/router';
import { truckRoutes } from '@/modules/truck/router';
import { DesignSystemPreview } from '@design/preview';
import { AppShell } from './AppShell';
import { legacyRoutes } from './legacyRoutes';

export const router = createBrowserRouter([
  { path: '/design-system', element: <DesignSystemPreview /> },
  ...legacyRoutes,
  ...createShellRoutes({
    layout: <AppShell />,
    guard: <RequireMove />,
    routes: [
      ...boxesRoutes,
      ...apartmentRoutes,
      ...movesRoutes,
      ...truckRoutes,
      ...assistantRoutes,
    ],
    settingsContent: (
      <>
        <PendingUploadsCard />
        <MediaUsageCard />
        <AiStorageCard />
      </>
    ),
    aiContent: <AiSettingsPanel />,
  }),
]);
