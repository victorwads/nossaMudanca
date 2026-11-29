import type { ModuleNavigation } from '@/shared/navigation/contribution';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from './features/membership/context/moveContext';
import { membershipPaths } from './features/membership/paths';

export function useMovesNavigation(): ModuleNavigation {
  const { scoped: t } = useTranslation((translation) => translation.moves.membership);
  const { current } = useMoves();
  if (!current) return {};
  return {
    shortcut: {
      id: 'moves',
      title: t.shortcut.title(current.name || t.create.defaultName),
      description: t.shortcut.description,
      to: membershipPaths.settings,
      actionLabel: t.shortcut.action,
    },
  };
}
