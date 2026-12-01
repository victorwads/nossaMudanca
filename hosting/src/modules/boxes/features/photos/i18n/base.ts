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
  extractedText: string;
  listLabel: string;
  openPhoto: (index: number) => string;
  descriptionLabel: string;
  extractedTextLabel: string;
  pending: string;
  noText: string;
  byAi: string;
  sourceDevice: string;
  sourceCloud: string;
  sourceManual: string;
  byYou: string;
  saveDescription: string;
  saved: string;
  saveError: string;
  remove: string;
  confirmRemove: string;
  close: string;
  localUnavailable: string;
}
