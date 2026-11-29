import type { Translation } from '@wads.dev/i18n-ts';

export default interface PhotosTranslation extends Translation {
  boxTitle: (count: number) => string;
  itemTitle: (count: number) => string;
  add: string;
  boxHint: string;
  addFromGallery: string;
  uploading: string;
  uploadError: string;
  loadError: string;
  empty: string;
  photoAlt: (index: number) => string;
  pendingDescription: string;
  sheetTitle: string;
  description: string;
  descriptionPlaceholder: string;
  extractedText: string;
  saveDescription: string;
  saved: string;
  saveError: string;
  remove: string;
  confirmRemove: string;
  close: string;
  localUnavailable: string;
}
