import type { RouteObject } from 'react-router';
import { ReplacePath } from '@/shared/navigation/ReplacePath';
import { BoxRepositoryProvider } from './context/BoxRepositoryProvider';
import { BOX_LABELS_SEGMENT, BOX_TAB_SEGMENTS, packingPaths } from './paths';
import { BatchLabelsPage } from './screens/BatchLabels.page';
import { BoxAudiosPage } from './screens/BoxAudios.page';
import { BoxDetailPage } from './screens/BoxDetail.page';
import { BoxInfoPage } from './screens/BoxInfo.page';
import { BoxItemsPage } from './screens/BoxItems.page';
import { BoxLabelPage } from './screens/BoxLabel.page';
import { BoxesWorkspacePage } from './screens/BoxesWorkspace.page';
import { BoxPhotosPage } from './screens/BoxPhotos.page';
import { ItemDetailPage } from './screens/ItemDetail.page';

export const packingRoutes: RouteObject[] = [
  {
    path: packingPaths.list.slice(1),
    element: <BoxRepositoryProvider />,
    children: [
      // Rota estática: tem precedência sobre :code (códigos são CX-NNN).
      { path: BOX_LABELS_SEGMENT, element: <BatchLabelsPage /> },
      {
        element: <BoxesWorkspacePage />,
        children: [
          { index: true },
          {
            // Abas da caixa: a URL indica a aba ativa (/boxes/CX-001/items).
            path: ':code',
            element: <BoxDetailPage />,
            children: [
              { index: true, element: <ReplacePath to={BOX_TAB_SEGMENTS.detalhes} /> },
              { path: BOX_TAB_SEGMENTS.detalhes, element: <BoxInfoPage /> },
              { path: BOX_TAB_SEGMENTS.itens, element: <BoxItemsPage /> },
              { path: `${BOX_TAB_SEGMENTS.itens}/:itemId`, element: <ItemDetailPage /> },
              { path: BOX_TAB_SEGMENTS.fotos, element: <BoxPhotosPage /> },
              { path: BOX_TAB_SEGMENTS.audios, element: <BoxAudiosPage /> },
              { path: BOX_TAB_SEGMENTS.etiqueta, element: <BoxLabelPage /> },
            ],
          },
        ],
      },
    ],
  },
];
