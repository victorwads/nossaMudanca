import type { Translation } from '@wads.dev/i18n-ts';

export default interface QueuePopoverTranslation extends Translation {
  settingsLabel: (queue: string) => string;
  loading: string;
  empty: string;
  more: (count: string) => string;
  boxPhoto: (code: string) => string;
  itemPhoto: (code: string) => string;
  audioTitle: (number: string) => string;
  play: (code: string) => string;
  pause: (code: string) => string;
  audioError: string;
}
