import type { ReactNode } from 'react';
import { Button } from '@design/buttons';
import { Card, Stack } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { Text } from '@design/typography';
import { useStorageViewModel } from './Storage.viewmodel';

export function StoragePage({ children }: { children: ReactNode }) {
  const vm = useStorageViewModel();
  return (
    <Stack gap={3}>
      {children}
      <Card>
        <Stack gap={3}>
          <Text variant="strong">{vm.t.deviceTitle}</Text>
          {vm.measuring && <Loading label={vm.t.measuring} />}
          {vm.measureFailed && <Banner tone="error">{vm.t.measureError}</Banner>}
          {vm.deviceLines.length > 0 && (
            <Stack gap={1}>
              {vm.deviceLines.map((line) => (
                <Text key={line} variant="small">
                  {line}
                </Text>
              ))}
            </Stack>
          )}
          {vm.feedback && <Banner tone={vm.feedback.tone}>{vm.feedback.text}</Banner>}
          <Button variant="secondary" block disabled={vm.busy} onClick={vm.clearMedia}>
            {vm.t.clearMedia}
          </Button>
          <Text variant="small">{vm.t.mediaCacheHint}</Text>
          <Stack gap={1}>
            <Button variant="danger" block disabled={vm.busy} onClick={vm.clearOffline}>
              {vm.t.clearOffline}
            </Button>
            <Text variant="small">{vm.t.clearOfflineHint}</Text>
          </Stack>
        </Stack>
      </Card>
    </Stack>
  );
}
