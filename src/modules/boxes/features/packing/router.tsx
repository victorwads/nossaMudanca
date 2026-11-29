import type { RouteObject } from 'react-router';
import { BoxRepositoryProvider } from './context/BoxRepositoryProvider';
import { BoxDetailPage } from './screens/BoxDetail.page';
import { BoxListPage } from './screens/BoxList.page';

export const packingRoutes: RouteObject[] = [
  {
    path: 'caixas',
    element: <BoxRepositoryProvider />,
    children: [
      { index: true, element: <BoxListPage /> },
      { path: ':code', element: <BoxDetailPage /> },
    ],
  },
];
