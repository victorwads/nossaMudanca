import type { Translation } from '@wads.dev/i18n-ts';

export default interface AuthTranslation extends Translation {
  title: string;
  description: string;
  signIn: string;
  signingIn: string;
  signOut: string;
  signOutConfirm: string;
  cancel: string;
  settings: string;
  account: string;
  openAccount: string;
  close: string;
  unnamed: string;
  localMode: string;
  checking: string;
  error: string;
  phoneTitle: string;
  phoneLabel: string;
  codeLabel: string;
  sendCode: string;
  confirmCode: string;
}
