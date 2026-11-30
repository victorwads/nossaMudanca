import type { Translation } from '@wads.dev/i18n-ts';
import type ApartmentTranslation from '@/modules/apartment/i18n/base';
import type AssistantTranslation from '@/modules/assistant/i18n/base';
import type BoxesTranslation from '@/modules/boxes/i18n/base';
import type LabelsTranslation from '@/modules/labels/i18n/base';
import type MovesTranslation from '@/modules/moves/i18n/base';
import type ShellTranslation from '@/modules/shell/i18n/base';
import type TruckTranslation from '@/modules/truck/i18n/base';

import type Viewer3DTranslation from '@design/viewer3d/i18n/base';

export default interface AppTranslation extends Translation {
  viewer3d: Viewer3DTranslation;
  commons: {
    retry: string;
  };
  shell: ShellTranslation;
  boxes: BoxesTranslation;
  apartment: ApartmentTranslation;
  assistant: AssistantTranslation;
  labels: LabelsTranslation;
  moves: MovesTranslation;
  truck: TruckTranslation;
}
