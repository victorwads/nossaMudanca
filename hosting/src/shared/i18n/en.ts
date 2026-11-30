import type AppTranslation from './base';
import apartment from '@/modules/apartment/i18n/en';
import assistant from '@/modules/assistant/i18n/en';
import boxes from '@/modules/boxes/i18n/en';
import labels from '@/modules/labels/i18n/en';
import moves from '@/modules/moves/i18n/en';
import shell from '@/modules/shell/i18n/en';
import truck from '@/modules/truck/i18n/en';

import viewer3d from '@design/viewer3d/i18n/en';

const en: AppTranslation = {
  viewer3d,
  commons: { retry: 'Try again' },
  shell,
  boxes,
  apartment,
  assistant,
  labels,
  moves,
  truck,
};

export default en;
