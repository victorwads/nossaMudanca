import type AppTranslation from './base';
import apartment from '@/modules/apartment/i18n/pt';
import assistant from '@/modules/assistant/i18n/pt';
import boxes from '@/modules/boxes/i18n/pt';
import labels from '@/modules/labels/i18n/pt';
import moves from '@/modules/moves/i18n/pt';
import shell from '@/modules/shell/i18n/pt';
import truck from '@/modules/truck/i18n/pt';

import viewer3d from '@design/viewer3d/i18n/pt';

const pt: AppTranslation = {
  viewer3d,
  commons: { retry: 'Tentar novamente' },
  shell,
  boxes,
  apartment,
  assistant,
  labels,
  moves,
  truck,
};

export default pt;
