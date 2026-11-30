import type TruckTranslation from './base';
import planning from '../features/planning/i18n/en';

const en: TruckTranslation = {
  navigation: {
    label: 'Transport',
    phaseTitle: 'Plan the load',
    phaseDescription: 'Plan in 3D where each box goes in the cargo vehicle.',
  },
  planning,
};

export default en;
