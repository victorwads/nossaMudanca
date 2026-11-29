import { Button } from '@design/buttons';
import { Card, Screen, Section, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Text } from '@design/typography';
import { AddMemberPanel } from '../components/AddMemberPanel';
import { MemberList } from '../components/MemberList';
import { MoveDetailsFields } from '../components/MoveDetailsFields';
import { MyInviteCard } from '../components/MyInviteCard';
import { useCreateMoveViewModel } from './CreateMove.viewmodel';

/** Primeira mudança: exibida quando o usuário ainda não participa de nenhuma. */
export function CreateMovePage() {
  const vm = useCreateMoveViewModel({ firstMove: true });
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
        {!vm.local && (
          <Section title={vm.t.joinTitle}>
            <Text variant="small">{vm.t.joinHelp}</Text>
            <MyInviteCard />
          </Section>
        )}
      </Stack>
    </Screen>
  );
}
