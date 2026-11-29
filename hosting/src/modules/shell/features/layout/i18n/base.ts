import type { Translation } from '@wads.dev/i18n-ts';

export default interface LayoutTranslation extends Translation {
  appName: string;
  navigationLabel: string;
  home: string;
  notFoundTitle: string;
  notFoundDescription: string;
  backHome: string;
}
