import type { Translation } from '@wads.dev/i18n-ts';

export default interface ChatTranslation extends Translation {
  title: string;
  subtitle: string;
  soonTitle: string;
  soonDescription: string;
  plannedTitle: string;
  planned: string[];
}
