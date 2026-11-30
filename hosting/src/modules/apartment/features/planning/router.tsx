import type { RouteObject } from 'react-router';
import { ReplacePath } from '@/shared/navigation/ReplacePath';
import { PlanRepositoryProvider } from './context/PlanRepositoryProvider';
import { APARTMENT_TAB_SEGMENTS, planningPaths } from './paths';
import { ApartmentPlanPage } from './screens/ApartmentPlan.page';
import { Floor2DPage } from './screens/Floor2D.page';
import { Floor3DPage } from './screens/Floor3D.page';
import { FurnitureListPage } from './screens/FurnitureList.page';
import { FurnitureEditorPage } from './screens/FurnitureEditor.page';
import { CatalogPage } from './screens/Catalog.page';

export const planningRoutes: RouteObject[] = [
  {
    path: planningPaths.root.slice(1),
    element: <PlanRepositoryProvider />,
    children: [
      {
        // Abas do plano: a URL indica a aba ativa (/home/floor-plan).
        element: <ApartmentPlanPage />,
        children: [
          { index: true, element: <ReplacePath to={APARTMENT_TAB_SEGMENTS.planta} /> },
          { path: APARTMENT_TAB_SEGMENTS.planta, element: <Floor2DPage /> },
          { path: APARTMENT_TAB_SEGMENTS['3d'], element: <Floor3DPage /> },
          { path: APARTMENT_TAB_SEGMENTS.moveis, element: <FurnitureListPage /> },
          {
            path: `${APARTMENT_TAB_SEGMENTS.moveis}/:furnitureId`,
            element: <FurnitureEditorPage />,
          },
          { path: APARTMENT_TAB_SEGMENTS.catalogo, element: <CatalogPage /> },
        ],
      },
    ],
  },
];
