import type TruckTranslation from './base';
import planning from '../features/planning/i18n/pt';

const pt: TruckTranslation = {
  navigation: {
    label: 'Caminhão',
    phaseTitle: 'Carregar o caminhão',
    phaseDescription: 'Planejar em 3D a posição de cada caixa no caminhão.',
  },
  planning,
};

export default pt;
