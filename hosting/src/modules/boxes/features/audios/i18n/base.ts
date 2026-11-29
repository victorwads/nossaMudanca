import type { Translation } from '@wads.dev/i18n-ts';

export default interface AudiosTranslation extends Translation {
  boxTitle: (count: number) => string;
  boxHint: string;
  holdToRecord: string;
  holdHint: string;
  starting: string;
  level: string;
  tooShort: string;
  uploading: string;
  uploaded: string;
  uploadError: string;
  tooLarge: string;
  permissionDenied: string;
  unsupported: string;
  noMicrophone: string;
  micBusy: string;
  micTimeout: string;
  micReady: string;
  retry: string;
  loading: string;
  loadError: string;
  empty: string;
  listLabel: string;
  clipTitle: (date: Date) => string;
  clipMeta: (duration: string, author: string) => string;
  player: (date: Date) => string;
  pendingTranscript: string;
  aiTranscript: string;
  unknownAuthor: string;
  you: string;
  remove: string;
  confirmRemove: string;
  removeError: string;
  localUnavailable: string;
}
