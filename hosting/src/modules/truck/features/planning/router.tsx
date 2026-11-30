import type { RouteObject } from 'react-router';
import { TruckPlanRepositoryProvider } from './context/TruckPlanRepositoryProvider';
import { ReplacePath } from '@/shared/navigation/ReplacePath';
import { planningPaths, truckTabs } from './paths';
import { TruckPlanPage } from './screens/TruckPlan.page';

export const planningRoutes: RouteObject[] = [
  {
    path: planningPaths.plan.slice(1),
    element: <TruckPlanRepositoryProvider />,
    children: [
      { index: true, element: <ReplacePath to={planningPaths.tab('3d')} /> },
      ...truckTabs.map((tab) => ({ path: tab, element: <TruckPlanPage tab={tab} /> })),
    ],
  },
];
