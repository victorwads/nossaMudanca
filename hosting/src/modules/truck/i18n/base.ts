import type { Translation } from '@wads.dev/i18n-ts';

export default interface TruckTranslation extends Translation {
  navigation: {
    label: string;
    phaseTitle: string;
    phaseDescription: string;
  };
  planning: {
    title: string;
    comingSoonTitle: string;
    comingSoonDescription: string;
  };
}
