import { Navigate, type RouteObject } from 'react-router';
import { BoxRepositoryProvider } from './context/BoxRepositoryProvider';
import { BatchLabelsPage } from './screens/BatchLabels.page';
import { BoxAudiosPage } from './screens/BoxAudios.page';
import { BoxDetailPage } from './screens/BoxDetail.page';
import { BoxInfoPage } from './screens/BoxInfo.page';
import { BoxItemsPage } from './screens/BoxItems.page';
import { BoxLabelPage } from './screens/BoxLabel.page';
import { BoxListPage } from './screens/BoxList.page';
import { BoxPhotosPage } from './screens/BoxPhotos.page';
import { ItemDetailPage } from './screens/ItemDetail.page';

export const packingRoutes: RouteObject[] = [
  {
    path: 'caixas',
    element: <BoxRepositoryProvider />,
    children: [
      { index: true, element: <BoxListPage /> },
      // Rota estática: tem precedência sobre :code (códigos são CX-NNN).
      { path: 'etiquetas', element: <BatchLabelsPage /> },
      {
        // Abas da caixa: a URL indica a aba ativa (/caixas/CX-001/itens).
        path: ':code',
        element: <BoxDetailPage />,
        children: [
          { index: true, element: <Navigate to="detalhes" replace /> },
          { path: 'detalhes', element: <BoxInfoPage /> },
          { path: 'itens', element: <BoxItemsPage /> },
          { path: 'itens/:itemId', element: <ItemDetailPage /> },
          { path: 'fotos', element: <BoxPhotosPage /> },
          { path: 'audios', element: <BoxAudiosPage /> },
          { path: 'etiqueta', element: <BoxLabelPage /> },
        ],
      },
    ],
  },
];
