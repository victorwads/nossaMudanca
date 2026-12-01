import type { Translation } from '@wads.dev/i18n-ts';

export default interface PhotosTranslation extends Translation {
  boxTitle: (count: number) => string;
  itemTitle: (count: number) => string;
  add: string;
  boxHint: string;
  addFromGallery: string;
  uploading: string;
  loading: string;
  pendingListLabel: string;
  uploadError: string;
  loadError: string;
  empty: string;
  photoAlt: (index: number) => string;
  pendingDescription: string;
  sheetTitle: string;
  description: string;
  descriptionPlaceholder: string;
  listLabel: string;
  openPhoto: (index: number) => string;
  descriptionLabel: string;
  extractedTextLabel: string;
  pending: string;
  noText: string;
  byAi: string;
  sourceDevice: string;
  sourceCloud: string;
  sourceMcp: string;
  sourceManual: string;
  byYou: string;
  saveDescription: string;
  saved: string;
  saveError: string;
  remove: string;
  cancel: string;
  confirmRemove: string;
  clearDescription: string;
  clearExtractedText: string;
  confirmClearDescription: string;
  confirmClearExtractedText: string;
  textCleared: string;
  close: string;
  localUnavailable: string;
  /** Caixa fechada: não aceita fotos nem áudios novos até ser reaberta. */
  closedHint: string;
  /** Botão do aviso de caixa fechada: reabre a caixa para voltar a adicionar mídia. */
  reopenBox: string;
}
