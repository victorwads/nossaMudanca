import type { RouteObject } from 'react-router';
import { TruckPlanRepositoryProvider } from './context/TruckPlanRepositoryProvider';
import { planningPaths } from './paths';
import { TruckPlanPage } from './screens/TruckPlan.page';

export const planningRoutes: RouteObject[] = [
  {
    path: planningPaths.plan.slice(1),
    element: <TruckPlanRepositoryProvider />,
    children: [{ index: true, element: <TruckPlanPage /> }],
  },
];
