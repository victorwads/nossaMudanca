import type { ComponentName } from './reference';
import { Button } from '../buttons';
import {
  AppFrame,
  Row,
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

export function ContainersPreview({ name }: { name: ComponentName<'containers'> }) {
  switch (name) {
    case 'AppFrame':
      return (
        <AppFrame header={<Card>Header</Card>} navigation={<Card>Navigation</Card>}>
          <Card>Content</Card>
        </AppFrame>
      );
    case 'Card':
      return <Card>Content</Card>;
    case 'Collapsible':
      return (
        <>
          <Collapsible title="Details" summary="Additional information" defaultOpen>
            <Card>Open details</Card>
          </Collapsible>
          <Collapsible title="More details">
            <Card>Hidden until opened</Card>
          </Collapsible>
        </>
      );
    case 'PanelGrid':
      return (
        <PanelGrid>
          <Card>First panel</Card>
          <Card>Second panel</Card>
        </PanelGrid>
      );
    case 'SceneLayout':
      return (
        <SceneLayout
          controls={<Card>Controls</Card>}
          scene={<Card>Scene</Card>}
          panel={<Card>Details</Card>}
        />
      );
    case 'Screen':
      return (
        <Screen embedded title="Screen" subtitle="Subtitle" actions={<Button>Action</Button>}>
          <Card>Content</Card>
        </Screen>
      );
    case 'Section':
      return (
        <Section title="Section">
          <Card>Content</Card>
        </Section>
      );
    case 'SplitLayout':
      return (
        <>
          <SplitLayout variant="master-detail" leading={<Card>Items</Card>} showDetail>
            <Card>Selected item</Card>
          </SplitLayout>
          <SplitLayout variant="settings" leading={<Card>Preferences</Card>}>
            <Card>Settings</Card>
          </SplitLayout>
        </>
      );
    case 'Stack':
      return (
        <Stack gap={2}>
          <Card>A</Card>
          <Card>B</Card>
        </Stack>
      );
    case 'StatStrip':
      return (
        <StatStrip
          label="Move statistics"
          items={[
            { label: 'Boxes', value: '12' },
            { label: 'Packed', value: '8' },
          ]}
        />
      );
    case 'Row':
      return (
        <Row gap={2} justify="between">
          <Card>A</Card>
          <Card>B</Card>
        </Row>
      );
  }
}
