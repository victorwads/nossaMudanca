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
  pending: string;
  transcriptLabel: string;
  byAi: string;
  sourceDevice: string;
  sourceCloud: string;
  sourceMcp: string;
  noSpeech: string;
  sourceManual: string;
  aiTranscript: string;
  unknownAuthor: string;
  you: string;
  remove: string;
  cancel: string;
  confirmRemove: string;
  clearTranscript: string;
  confirmClearTranscript: string;
  transcriptCleared: string;
  clearTranscriptError: string;
  removeError: string;
  localUnavailable: string;
  /** Caixa fechada: não aceita fotos nem áudios novos até ser reaberta. */
  closedHint: string;
  /** Botão do aviso de caixa fechada: reabre a caixa para voltar a adicionar mídia. */
  reopenBox: string;
}
