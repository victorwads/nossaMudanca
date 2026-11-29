import type { Translation } from '@wads.dev/i18n-ts';

export default interface AuthTranslation extends Translation {
  title: string;
  description: string;
  signIn: string;
  signingIn: string;
  signOut: string;
  localMode: string;
  checking: string;
  error: string;
}
