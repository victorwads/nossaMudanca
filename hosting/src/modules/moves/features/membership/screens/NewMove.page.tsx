import { Button } from '@design/buttons';
import { Card, Screen, Section, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Text } from '@design/typography';
import { AddMemberPanel } from '../components/AddMemberPanel';
import { MemberList } from '../components/MemberList';
import { MoveDetailsFields } from '../components/MoveDetailsFields';
import { useCreateMoveViewModel } from './CreateMove.viewmodel';

/** Criar outra mudança a partir da tela da mudança. */
export function NewMovePage() {
  const vm = useCreateMoveViewModel({ firstMove: false });
  return (
    <Screen title={vm.title}>
      <Text variant="muted">{vm.intro}</Text>
      <Stack gap={4}>
        <Card>
          <MoveDetailsFields value={vm.details} onChange={vm.setDetails} nameError={vm.nameError} />
        </Card>
        {!vm.local && (
          <Section title={vm.t.membersTitle}>
            <MemberList members={vm.members} />
            <AddMemberPanel existing={vm.existingUids} onAdd={vm.addInvite} />
          </Section>
        )}
        {vm.error && <Banner tone="error">{vm.error}</Banner>}
        <Button size="large" block onClick={vm.submit} disabled={vm.saving}>
          {vm.saving ? vm.t.creating : vm.t.submit}
        </Button>
      </Stack>
    </Screen>
  );
}
