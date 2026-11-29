import type PhotosTranslation from './base';

const pt: PhotosTranslation = {
  boxTitle: (count) => (count === 0 ? 'Fotos da caixa' : `Fotos da caixa (${count})`),
  itemTitle: (count) => (count === 0 ? 'Fotos do item' : `Fotos do item (${count})`),
  add: '📷 Adicionar foto (câmera)',
  addFromGallery: '🖼️ Escolher da galeria',
  boxHint:
    'Fotos da caixa inteira (por fora, por dentro). As fotos de cada item ficam no detalhe do item.',
  uploading: 'Enviando foto…',
  loading: 'Carregando fotos…',
  pendingListLabel: 'Fotos aguardando envio',
  uploadError: 'Não foi possível enviar a foto.',
  loadError: 'Não foi possível carregar as fotos.',
  empty: 'Nenhuma foto ainda.',
  photoAlt: (index) => `Foto ${index}`,
  pendingDescription: 'Sem descrição (pendente)',
  sheetTitle: 'Foto',
  description: 'Descrição (opcional)',
  descriptionPlaceholder: 'O que aparece na foto?',
  extractedText: 'Texto na foto (lido pela IA)',
  listLabel: 'Fotos',
  openPhoto: (index) => `Abrir foto ${index} para editar a descrição`,
  descriptionLabel: 'Descrição',
  extractedTextLabel: 'Texto na foto',
  pending: 'pendente',
  noText: 'Nenhum texto na foto.',
  byAi: 'IA',
  byYou: 'você',
  saveDescription: 'Salvar descrição',
  saved: 'Descrição salva.',
  saveError: 'Não foi possível salvar.',
  remove: 'Excluir foto',
  confirmRemove: 'Excluir esta foto?',
  close: 'Fechar',
  localUnavailable: 'Fotos exigem login (indisponível no modo local).',
};

export default pt;
