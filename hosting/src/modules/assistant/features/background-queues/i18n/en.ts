import type QueuePopoverTranslation from './base';

const en: QueuePopoverTranslation = {
  settingsLabel: (queue) => `Open ${queue} settings`,
  loading: 'Loading the list…',
  empty: 'Nothing pending right now.',
  more: (count) => `and ${count} more`,
  boxPhoto: (code) => `Photo of box ${code}`,
  itemPhoto: (code) => `Item photo in box ${code}`,
  boxPhotoKind: 'Box',
  itemPhotoKind: 'Item',
  audioTitle: (number) => `Audio ${number}`,
  play: (code) => `Play audio from ${code}`,
  pause: (code) => `Pause audio from ${code}`,
  audioError: 'Could not play this audio',
};

export default en;
