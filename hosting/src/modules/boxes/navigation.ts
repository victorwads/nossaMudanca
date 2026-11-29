import type { ModuleNavigation } from '@/shared/navigation/contribution';
import { useTranslation } from '@/shared/i18n';
import { packingPaths } from './features/packing/paths';

export function useBoxesNavigation(): ModuleNavigation {
  const { scoped: t } = useTranslation((translation) => translation.boxes.navigation);
  return {
    item: { id: 'boxes', to: packingPaths.list, label: t.label, icon: '📦' },
    phase: {
      id: 'packing',
      step: 1,
      title: t.phaseTitle,
      description: t.phaseDescription,
      to: packingPaths.list,
      available: true,
    },
  };
}
