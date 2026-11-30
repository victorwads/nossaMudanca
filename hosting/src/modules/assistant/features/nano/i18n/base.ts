import type { Translation } from '@wads.dev/i18n-ts';

export default interface NanoTranslation extends Translation {
  desktopHint: string;
  enableHint: (address: string) => string;
  pasteHint: string;
  copy: string;
  copied: string;
  copyFailed: string;
}
