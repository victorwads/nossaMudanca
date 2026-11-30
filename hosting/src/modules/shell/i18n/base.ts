import type { Translation } from '@wads.dev/i18n-ts';
import type AuthTranslation from '../features/auth/i18n/base';
import type InstallTranslation from '../features/install/i18n/base';
import type LayoutTranslation from '../features/layout/i18n/base';
import type PhasesTranslation from '../features/phases/i18n/base';
import type PlannerDocsTranslation from '../features/planner-docs/i18n/base';
import type SettingsTranslation from '../features/settings/i18n/base';

export default interface ShellTranslation extends Translation {
  auth: AuthTranslation;
  install: InstallTranslation;
  layout: LayoutTranslation;
  phases: PhasesTranslation;
  plannerDocs: PlannerDocsTranslation;
  settings: SettingsTranslation;
}
