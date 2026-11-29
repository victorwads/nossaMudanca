import type { RouteObject } from 'react-router';
import { TruckPlanRepositoryProvider } from './context/TruckPlanRepositoryProvider';
import { TruckPlanPage } from './screens/TruckPlan.page';

export const planningRoutes: RouteObject[] = [
  {
    path: 'caminhao',
    element: <TruckPlanRepositoryProvider />,
    children: [{ index: true, element: <TruckPlanPage /> }],
  },
];
