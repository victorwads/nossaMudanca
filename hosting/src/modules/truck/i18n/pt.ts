import type TruckTranslation from './base';
import planning from '../features/planning/i18n/pt';

const pt: TruckTranslation = {
  navigation: {
    label: 'Transporte',
    phaseTitle: 'Carregar o transporte',
    phaseDescription: 'Planejar em 3D a posição de cada caixa no veículo de carga.',
  },
  planning,
};

export default pt;
