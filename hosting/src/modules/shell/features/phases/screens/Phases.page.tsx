import { ButtonLink } from '@design/buttons';
import { Card, Row, Screen, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { PhaseTiles } from '@design/navigation';
import { Text, Title } from '@design/typography';
import { usePhasesViewModel } from './Phases.viewmodel';

export function PhasesPage() {
  const vm = usePhasesViewModel();
  return (
    <Screen title={vm.t.title} subtitle={vm.t.subtitle}>
      <PhaseTiles items={vm.phases} unavailableLabel={vm.t.unavailable}>
        <Card>
          <Stack gap={2}>
            <Title>
              {vm.unpack.step}. {vm.unpack.title}
            </Title>
            <Text variant="muted">{vm.unpack.description}</Text>
            <Row>
              <ButtonLink to={vm.unpack.assistant.to}>{vm.unpack.assistant.label}</ButtonLink>
              <ButtonLink to={vm.unpack.newHome.to} variant="secondary">
                {vm.unpack.newHome.label}
              </ButtonLink>
            </Row>
          </Stack>
        </Card>
      </PhaseTiles>
      {vm.shortcuts.map((shortcut) => (
        <Card key={shortcut.id}>
          <Row justify="between">
            <Stack gap={1}>
              <Text variant="strong">{shortcut.title}</Text>
              <Text variant="small">{shortcut.description}</Text>
            </Stack>
            <ButtonLink to={shortcut.to} variant="secondary">
              {shortcut.actionLabel}
            </ButtonLink>
          </Row>
        </Card>
      ))}
      {vm.localMode && <Banner tone="warning">{vm.t.localModeNotice}</Banner>}
    </Screen>
  );
}
