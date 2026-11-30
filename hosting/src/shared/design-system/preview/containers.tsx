import { Button } from '../buttons';
import {
  AppFrame,
  Card,
  Collapsible,
  PanelGrid,
  SceneLayout,
  Screen,
  Section,
  SplitLayout,
  Stack,
  StatStrip,
} from '../containers';

export function ContainersPreview() {
  return (
    <Stack>
      <Screen
        embedded
        title="Move overview"
        subtitle="Your progress at a glance"
        actions={<Button>New box</Button>}
      >
        <Section title="Summary">
          <StatStrip
            label="Move statistics"
            items={[
              { label: 'Boxes', value: '12' },
              { label: 'Packed', value: '8' },
            ]}
          />
        </Section>
      </Screen>
      <PanelGrid>
        <Card>First panel</Card>
        <Card>Second panel</Card>
      </PanelGrid>
      <Collapsible title="Details" summary="Additional information" defaultOpen>
        <Card>Open details</Card>
      </Collapsible>
      <Collapsible title="More details">
        <Card>Hidden until opened</Card>
      </Collapsible>
      <SplitLayout variant="master-detail" leading={<Card>Items</Card>} showDetail>
        <Card>Selected item</Card>
      </SplitLayout>
      <SplitLayout variant="settings" leading={<Card>Preferences</Card>}>
        <Card>Settings</Card>
      </SplitLayout>
      <SceneLayout
        controls={<Card>Controls</Card>}
        scene={<Card>Scene</Card>}
        panel={<Card>Details</Card>}
      />
      <AppFrame header={<Card>Header</Card>} navigation={<Card>Navigation</Card>}>
        <Card>Content</Card>
      </AppFrame>
    </Stack>
  );
}
