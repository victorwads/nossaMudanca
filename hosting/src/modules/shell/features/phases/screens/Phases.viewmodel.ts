import { useTranslation } from '@/shared/i18n';
import { useSession } from '../../auth';
import { useModuleNavigation } from '../../layout/context/navigationContext';

export function usePhasesViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.shell.phases);
  const session = useSession();
  const contributions = useModuleNavigation();
  const phases = contributions
    .flatMap((contribution) => (contribution.phase ? [contribution.phase] : []))
    .sort((a, b) => a.step - b.step);
  const shortcuts = contributions.flatMap((contribution) =>
    contribution.shortcut ? [contribution.shortcut] : [],
  );
  return {
    t,
    phases,
    unpack: {
      step: 4,
      title: t.unpackTitle,
      description: t.unpackDescription,
      assistant: { to: '/assistant', label: t.askAssistant },
      newHome: { to: '/home/3d', label: t.viewNewHome },
    },
    shortcuts,
    localMode: session.status === 'local',
  };
}
