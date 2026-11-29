import type BoxesTranslation from './base';
import packing from '../features/packing/i18n/pt';
import photos from '../features/photos/i18n/pt';
import audios from '../features/audios/i18n/pt';
import usage from '../features/usage/i18n/pt';
import uploads from '../features/uploads/i18n/pt';

const pt: BoxesTranslation = {
  navigation: {
    label: 'Caixas',
    phaseTitle: 'Encaixotar',
    phaseDescription: 'Criar caixas, listar os itens e imprimir etiquetas.',
  },
  packing,
  photos,
  audios,
  usage,
  uploads,
};

export default pt;
