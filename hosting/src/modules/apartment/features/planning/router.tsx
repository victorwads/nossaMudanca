import { Navigate, type RouteObject } from 'react-router';
import { PlanRepositoryProvider } from './context/PlanRepositoryProvider';
import { ApartmentPlanPage } from './screens/ApartmentPlan.page';
import { Floor2DPage } from './screens/Floor2D.page';
import { Floor3DPage } from './screens/Floor3D.page';
import { FurnitureListPage } from './screens/FurnitureList.page';

export const planningRoutes: RouteObject[] = [
  {
    path: 'apartamento',
    element: <PlanRepositoryProvider />,
    children: [
      {
        // Abas do plano: a URL indica a aba ativa (/apartamento/planta).
        element: <ApartmentPlanPage />,
        children: [
          { index: true, element: <Navigate to="planta" replace /> },
          { path: 'planta', element: <Floor2DPage /> },
          { path: '3d', element: <Floor3DPage /> },
          { path: 'moveis', element: <FurnitureListPage /> },
        ],
      },
    ],
  },
];
