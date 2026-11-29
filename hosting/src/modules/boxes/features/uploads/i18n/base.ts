import type { Translation } from '@wads.dev/i18n-ts';

export default interface UploadsTranslation extends Translation {
  saving: string;
  queued: string;
  uploading: (percent: number) => string;
  errorFailed: string;
  errorDenied: string;
  errorGone: string;
  retry: string;
  discard: string;
  confirmDiscard: string;
  pendingPhotoAlt: string;
  indicator: (count: number, percent: number) => string;
  indicatorErrors: (count: number) => string;
  settingsTitle: string;
  settingsHint: string;
  settingsEmpty: string;
  settingsUnsaved: string;
  photosLabel: string;
  audiosLabel: string;
  whereLabel: string;
  boxPhoto: (boxCode: string) => string;
  itemPhoto: (boxCode: string) => string;
  boxAudio: (boxCode: string) => string;
  capturedAt: (date: Date) => string;
}
