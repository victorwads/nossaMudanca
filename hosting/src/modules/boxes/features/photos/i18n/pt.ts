import type PhotosTranslation from './base';

const pt: PhotosTranslation = {
  boxTitle: (count) => (count === 0 ? 'Fotos da caixa' : `Fotos da caixa (${count})`),
  itemTitle: (count) => (count === 0 ? 'Fotos do item' : `Fotos do item (${count})`),
  add: '📷 Adicionar foto',
  addFromGallery: '🖼️ Da galeria',
  uploading: 'Enviando foto…',
  uploadError: 'Não foi possível enviar a foto.',
  loadError: 'Não foi possível carregar as fotos.',
  empty: 'Nenhuma foto ainda.',
  photoAlt: (index) => `Foto ${index}`,
  pendingDescription: 'Sem descrição (pendente)',
  sheetTitle: 'Foto',
  description: 'Descrição (opcional)',
  descriptionPlaceholder: 'O que aparece na foto?',
  saveDescription: 'Salvar descrição',
  saved: 'Descrição salva.',
  saveError: 'Não foi possível salvar.',
  remove: 'Excluir foto',
  confirmRemove: 'Excluir esta foto?',
  close: 'Fechar',
  localUnavailable: 'Fotos exigem login (indisponível no modo local).',
};

export default pt;
