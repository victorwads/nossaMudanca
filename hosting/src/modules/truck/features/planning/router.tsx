import type { RouteObject } from 'react-router';
import { TruckPlanPage } from './screens/TruckPlan.page';

export const planningRoutes: RouteObject[] = [{ path: 'caminhao', element: <TruckPlanPage /> }];
