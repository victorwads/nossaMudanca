import { Button } from '@design/buttons';
import { Card, Row, Screen, Section, Stack } from '@design/containers';
import { Badge, Banner } from '@design/feedback';
import { Form, TextField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Code, Text } from '@design/typography';
import { CreateMoveForm } from '../components/CreateMoveForm';
import { useMoveSettingsViewModel } from './MoveSettings.viewmodel';

export function MoveSettingsPage() {
  const vm = useMoveSettingsViewModel();
  return (
    <Screen title={vm.title} subtitle={vm.t.subtitle}>
      {vm.feedback && <Banner tone="info">{vm.feedback}</Banner>}

      <Section title={vm.t.movesTitle}>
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
        {!vm.local &&
          (vm.creatingAnother ? (
            <Card>
              <CreateMoveForm onCreated={vm.finishCreating} />
            </Card>
          ) : (
            <Button variant="ghost" onClick={vm.startCreating}>
              {vm.t.createAnother}
            </Button>
          ))}
      </Section>

      {vm.local ? (
        <Banner tone="warning">{vm.t.localNotice}</Banner>
      ) : (
        <>
          <Section title={vm.t.membersTitle}>
            <List>
              {vm.members.map((member) => (
                <ListItem
                  key={member.uid}
                  title={<Code>{member.uid}</Code>}
                  trailing={member.label && <Badge tone="neutral">{member.label}</Badge>}
                />
              ))}
            </List>
            <Card>
              <Form onSubmit={vm.addMember}>
                <Text variant="muted">{vm.t.addMemberHelp}</Text>
                <TextField
                  label={vm.t.memberUid}
                  placeholder={vm.t.memberUidPlaceholder}
                  value={vm.memberUid}
                  onChange={vm.setMemberUid}
                  error={vm.memberError}
                />
                <Button type="submit" block>
                  {vm.t.addMember}
                </Button>
              </Form>
            </Card>
          </Section>

          <Section title={vm.t.myUidTitle}>
            <Stack gap={2}>
              <Text variant="muted">{vm.t.myUidHelp}</Text>
              <Row gap={2}>
                <Code>{vm.userId}</Code>
                <Button variant="secondary" size="small" onClick={vm.copyUid}>
                  {vm.t.copy}
                </Button>
              </Row>
            </Stack>
          </Section>
        </>
      )}
    </Screen>
  );
}
