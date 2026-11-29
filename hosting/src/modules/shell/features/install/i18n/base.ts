import type { Translation } from '@wads.dev/i18n-ts';

export default interface InstallTranslation extends Translation {
  promptMessage: string;
  install: string;
  notNow: string;
  iosHint: string;
  gotIt: string;
  updateAvailable: string;
  reload: string;
}
