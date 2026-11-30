import type { ModuleNavigation } from '@/shared/navigation/contribution';
import { useTranslation } from '@/shared/i18n';
import { planningPaths } from './features/planning/paths';

export function useTruckNavigation(): ModuleNavigation {
  const { scoped: t } = useTranslation((translation) => translation.truck.navigation);
  return {
    item: { id: 'truck', to: planningPaths.plan, label: t.label, icon: '🚚' },
    phase: {
      id: 'truck',
      step: 2,
      title: t.phaseTitle,
      description: t.phaseDescription,
      to: planningPaths.plan,
      available: true,
    },
  };
}
