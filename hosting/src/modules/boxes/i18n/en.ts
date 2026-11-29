import type BoxesTranslation from './base';
import packing from '../features/packing/i18n/en';
import photos from '../features/photos/i18n/en';

const en: BoxesTranslation = {
  navigation: {
    label: 'Boxes',
    phaseTitle: 'Pack',
    phaseDescription: 'Create boxes, list their items and print labels.',
  },
  packing,
  photos,
};

export default en;
