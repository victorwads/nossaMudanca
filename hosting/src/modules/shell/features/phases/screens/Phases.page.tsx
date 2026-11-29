import { ButtonLink } from '@design/buttons';
import { Card, Screen, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { PhaseTiles } from '@design/navigation';
import { Text } from '@design/typography';
import { usePhasesViewModel } from './Phases.viewmodel';

export function PhasesPage() {
  const vm = usePhasesViewModel();
  return (
    <Screen title={vm.t.title} subtitle={vm.t.subtitle}>
      {vm.shortcuts.map((shortcut) => (
        <Card key={shortcut.id}>
          <Stack gap={2}>
            <Text variant="strong">{shortcut.title}</Text>
            <Text variant="small">{shortcut.description}</Text>
            <ButtonLink to={shortcut.to} variant="secondary" block>
              {shortcut.actionLabel}
            </ButtonLink>
          </Stack>
        </Card>
      ))}
      <PhaseTiles items={vm.phases} unavailableLabel={vm.t.unavailable} />
      {vm.localMode && <Banner tone="warning">{vm.t.localModeNotice}</Banner>}
    </Screen>
  );
}
