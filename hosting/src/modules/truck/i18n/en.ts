import type TruckTranslation from './base';
import planning from '../features/planning/i18n/en';

const en: TruckTranslation = {
  navigation: {
    label: 'Truck',
    phaseTitle: 'Load the truck',
    phaseDescription: 'Plan in 3D where each box goes in the truck.',
  },
  planning,
};

export default en;
