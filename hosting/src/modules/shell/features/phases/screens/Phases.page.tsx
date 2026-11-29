import { Screen } from '@design/containers';
import { Banner } from '@design/feedback';
import { PhaseTiles } from '@design/navigation';
import { usePhasesViewModel } from './Phases.viewmodel';

export function PhasesPage() {
  const vm = usePhasesViewModel();
  return (
    <Screen title={vm.t.title} subtitle={vm.t.subtitle}>
      <PhaseTiles items={vm.phases} unavailableLabel={vm.t.unavailable} />
      {vm.localMode && <Banner tone="warning">{vm.t.localModeNotice}</Banner>}
    </Screen>
  );
}
