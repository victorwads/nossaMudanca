import type { PhaseTileItem } from '@design/navigation';
import { useTranslation } from '@/shared/i18n';
import { useSession } from '../../auth';
import { useModuleNavigation } from '../../layout/context/navigationContext';

export function usePhasesViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.shell.phases);
  const session = useSession();
  const contributions = useModuleNavigation();
  const unpack: PhaseTileItem = {
    id: 'unpack',
    step: 3,
    title: t.unpackTitle,
    description: t.unpackDescription,
    to: '/',
    available: false,
  };
  const phases = [
    ...contributions.flatMap((contribution) => (contribution.phase ? [contribution.phase] : [])),
    unpack,
  ].sort((a, b) => a.step - b.step);
  return {
    t,
    phases,
    localMode: session.status === 'local',
  };
}
