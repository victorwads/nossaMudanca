import type { Translation } from '@wads.dev/i18n-ts';
import type PackingTranslation from '../features/packing/i18n/base';

export default interface BoxesTranslation extends Translation {
  navigation: {
    label: string;
    phaseTitle: string;
    phaseDescription: string;
  };
  packing: PackingTranslation;
}
