import type { Translation } from '@wads.dev/i18n-ts';

export default interface NanoTranslation extends Translation {
  toolsTitle: string;
  toolsSteps: string;
  copyTools: string;
  desktopHint: string;
  enableHint: (address: string) => string;
  pasteHint: string;
  copy: string;
  copied: string;
  copyFailed: string;
}
