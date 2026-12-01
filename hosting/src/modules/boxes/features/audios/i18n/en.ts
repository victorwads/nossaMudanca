import type AudiosTranslation from './base';

const en: AudiosTranslation = {
  boxTitle: (count) => (count === 0 ? 'Box audios' : `Box audios (${count})`),
  boxHint: 'Record a note saying what is in the box. The transcript shows up here when ready.',
  holdToRecord: 'Hold to record',
  holdHint: 'Hold the button while you speak and release to send.',
  starting: 'Opening the microphone…',
  level: 'Microphone level',
  tooShort:
    'Recording too short (under half a second): discarded. Hold the button while you speak.',
  uploading: 'Uploading audio…',
  uploaded: 'Audio uploaded.',
  uploadError: 'Could not upload the audio.',
  tooLarge: 'Audio too large (100 MB max). Record shorter clips.',
  permissionDenied:
    'No permission to use the microphone. Allow the microphone for this site in the browser settings and try again.',
  unsupported: 'This browser cannot record audio.',
  noMicrophone: 'No microphone found. Connect a microphone and try again.',
  micBusy: 'The microphone is in use by another app or tab. Close it and try again.',
  micTimeout:
    'The microphone did not respond within 8 seconds. Check whether the browser is asking for permission (icon in the address bar) and try again.',
  micReady: 'Microphone ready. Hold the button while you speak.',
  retry: 'Try again',
  loading: 'Loading audios…',
  loadError: 'Could not load the audios.',
  empty: 'No audios yet.',
  listLabel: 'Recorded audios',
  clipTitle: (date) => date.toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' }),
  clipMeta: (duration, author) => `${duration} · by ${author}`,
  player: (date) => `Audio from ${date.toLocaleString('en-US')}`,
  pendingTranscript: 'Transcript pending',
  pending: 'pending',
  transcriptLabel: 'Transcript',
  byAi: 'AI',
  sourceDevice: 'On device',
  sourceCloud: 'Cloud',
  sourceManual: 'Manual',
  aiTranscript: 'Transcribed by AI',
  unknownAuthor: 'move member',
  you: 'you',
  remove: 'Remove',
  confirmRemove: 'Remove this audio?',
  removeError: 'Could not remove the audio.',
  localUnavailable: 'Audios require signing in (unavailable in local mode).',
};

export default en;
