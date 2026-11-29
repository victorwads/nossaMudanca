import type UploadsTranslation from './base';

const en: UploadsTranslation = {
  saving: 'Saving on this device…',
  queued: 'Queued',
  uploading: (percent) => `Uploading… ${percent}%`,
  errorFailed: 'Upload failed (no internet or server error). It stays saved on this device.',
  errorDenied: 'Error: no permission to upload to this move.',
  errorGone: 'Error: the box or item no longer exists.',
  retry: 'Try again',
  discard: 'Discard',
  confirmDiscard:
    'Discard this upload? The file will be deleted from this device and not uploaded.',
  pendingPhotoAlt: 'Photo waiting to upload',
  indicator: (count, percent) => `⬆️ ${count} · ${percent}%`,
  indicatorErrors: (count) => `⚠️ ${count} failed`,
  settingsTitle: 'Pending uploads',
  settingsHint:
    'Photos and audio kept on this device until they reach the cloud. They stay here even if you close the app.',
  settingsEmpty: 'No pending uploads.',
  settingsUnsaved: 'Some uploads are not saved on this device yet: do not close the page now.',
  photosLabel: 'Pending photos',
  audiosLabel: 'Pending audio',
  whereLabel: 'Where',
  boxPhoto: (boxCode) => `Photo of box ${boxCode}`,
  itemPhoto: (boxCode) => `Item photo in box ${boxCode}`,
  boxAudio: (boxCode) => `Audio of box ${boxCode}`,
  capturedAt: (date) => date.toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' }),
};

export default en;
