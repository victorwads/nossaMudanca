import type { Translation } from '@wads.dev/i18n-ts';

export default interface PhasesTranslation extends Translation {
  title: string;
  subtitle: string;
  unavailable: string;
  localModeNotice: string;
  unpackTitle: string;
  unpackDescription: string;
  askAssistant: string;
  viewNewHome: string;
}
