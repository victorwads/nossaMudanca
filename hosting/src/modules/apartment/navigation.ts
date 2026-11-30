import type { ModuleNavigation } from '@/shared/navigation/contribution';
import { useTranslation } from '@/shared/i18n';
import { planningPaths } from './features/planning/paths';

export function useApartmentNavigation(): ModuleNavigation {
  const { scoped: t } = useTranslation((translation) => translation.apartment.navigation);
  return {
    item: { id: 'apartment', to: planningPaths.root, label: t.label, icon: '📐' },
    phase: {
      id: 'apartment',
      step: 3,
      title: t.phaseTitle,
      description: t.phaseDescription,
      to: planningPaths.root,
      available: true,
    },
  };
}
