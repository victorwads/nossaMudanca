import type { Translation } from '@wads.dev/i18n-ts';
import type PlanningTranslation from '../features/planning/i18n/base';

export default interface ApartmentTranslation extends Translation {
  navigation: {
    label: string;
    phaseTitle: string;
    phaseDescription: string;
  };
  planning: PlanningTranslation;
}
