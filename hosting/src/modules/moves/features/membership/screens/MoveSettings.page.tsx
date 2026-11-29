import { Button, ButtonLink } from '@design/buttons';
import { Card, Screen, Section, Stack } from '@design/containers';
import { Badge, Banner } from '@design/feedback';
import { List, ListItem } from '@design/lists';
import { AddMemberPanel } from '../components/AddMemberPanel';
import { MemberList } from '../components/MemberList';
import { MoveDetailsFields } from '../components/MoveDetailsFields';
import { MyInviteCard } from '../components/MyInviteCard';
import { useMoveSettingsViewModel } from './MoveSettings.viewmodel';

export function MoveSettingsPage() {
  const vm = useMoveSettingsViewModel();
  return (
    <Screen title={vm.title} subtitle={vm.t.subtitle}>
      {vm.feedback && (
        <Banner tone={vm.feedback.error ? 'error' : 'info'}>{vm.feedback.text}</Banner>
      )}

      <Section
        title={vm.t.movesTitle}
        actions={
          !vm.local && (
            <ButtonLink to={vm.newMoveTo} variant="secondary" size="small">
              {vm.t.createAnother}
            </ButtonLink>
          )
        }
      >
        <List>
          {vm.moves.map((move) => (
            <ListItem
              key={move.id}
              title={move.name}
              trailing={
                move.selected ? (
                  <Badge>{vm.t.currentBadge}</Badge>
                ) : (
                  <Button variant="secondary" size="small" onClick={move.select}>
                    {vm.t.select}
                  </Button>
                )
              }
            />
          ))}
        </List>
      </Section>

      {!vm.local && (
        <Section title={vm.t.membersTitle}>
          <MemberList members={vm.members} />
          <AddMemberPanel existing={vm.existingUids} onAdd={vm.addMember} />
        </Section>
      )}

      {vm.details && (
        <Section title={vm.t.detailsTitle}>
          <Card>
            <Stack gap={4}>
              <MoveDetailsFields
                value={vm.details}
                onChange={vm.setDetails}
                nameError={vm.nameError}
              />
              <Button block onClick={vm.saveDetails}>
                {vm.t.saveDetails}
              </Button>
            </Stack>
          </Card>
        </Section>
      )}

      {vm.local ? (
        <Banner tone="warning">{vm.t.localNotice}</Banner>
      ) : (
        <Section title={vm.t.myInviteTitle}>
          <MyInviteCard />
        </Section>
      )}
    </Screen>
  );
}
