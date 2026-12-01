import type { ReactNode } from 'react';
import { Button } from '@design/buttons';
import { Card, Collapsible, PanelGrid, Row, Stack, StatStrip } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { Text, Title } from '@design/typography';
import { useStorageViewModel } from './Storage.viewmodel';

export function StoragePage({ children }: { children: ReactNode }) {
  const vm = useStorageViewModel();
  return (
    <Stack gap={4}>
      <PanelGrid>
        <Card>
          <Stack gap={3}>
            <Stack gap={1}>
              <Title level={2}>{vm.t.mediaCacheTitle}</Title>
              <Text variant="small">{vm.t.mediaCacheHint}</Text>
            </Stack>
            {vm.measuring && <Loading label={vm.t.measuring} />}
            {vm.measureFailed && <Banner tone="warning">{vm.t.measureError}</Banner>}
            {vm.mediaStats.length > 0 && (
              <StatStrip items={vm.mediaStats} label={vm.t.mediaCacheTitle} />
            )}
            {vm.feedback && <Banner tone={vm.feedback.tone}>{vm.feedback.text}</Banner>}
            <Row>
              <Button variant="secondary" disabled={vm.busy} onClick={vm.clearMedia}>
                {vm.t.clearMedia}
              </Button>
            </Row>
          </Stack>
        </Card>
        <Collapsible title={vm.t.deviceTitle} summary={vm.usageLine}>
          {vm.usageLine &&
            vm.otherLines.map((line) => (
              <Text key={line} variant="small">
                {line}
              </Text>
            ))}
          {vm.measuring && <Text variant="small">{vm.t.measuring}</Text>}
          {vm.measureFailed && <Text variant="small">{vm.t.measureError}</Text>}
        </Collapsible>
      </PanelGrid>
      {children}
      <Card>
        <Stack gap={2}>
          <Title level={2}>{vm.t.offlineDataTitle}</Title>
          <Text variant="small">{vm.t.clearOfflineHint}</Text>
          <Row>
            <Button variant="danger" disabled={vm.busy} onClick={vm.clearOffline}>
              {vm.t.clearOffline}
            </Button>
          </Row>
        </Stack>
      </Card>
    </Stack>
  );
}
