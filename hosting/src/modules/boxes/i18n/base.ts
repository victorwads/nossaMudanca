import type { Translation } from '@wads.dev/i18n-ts';
import type PackingTranslation from '../features/packing/i18n/base';
import type PhotosTranslation from '../features/photos/i18n/base';
import type AudiosTranslation from '../features/audios/i18n/base';
import type UsageTranslation from '../features/usage/i18n/base';
import type UploadsTranslation from '../features/uploads/i18n/base';

export default interface BoxesTranslation extends Translation {
  navigation: {
    label: string;
    phaseTitle: string;
    phaseDescription: string;
  };
  packing: PackingTranslation;
  photos: PhotosTranslation;
  audios: AudiosTranslation;
  usage: UsageTranslation;
  uploads: UploadsTranslation;
}
