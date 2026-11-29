import type BoxesTranslation from './base';
import packing from '../features/packing/i18n/pt';
import photos from '../features/photos/i18n/pt';

const pt: BoxesTranslation = {
  navigation: {
    label: 'Caixas',
    phaseTitle: 'Encaixotar',
    phaseDescription: 'Criar caixas, listar os itens e imprimir etiquetas.',
  },
  packing,
  photos,
};

export default pt;
