import { Button } from '@design/buttons';
import { Row, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Text } from '@design/typography';
import type { NanoNoticeKind } from '../services/nanoModel';
import { useNanoAvailabilityNoticeViewModel } from './NanoAvailabilityNotice.viewmodel';

export function NanoAvailabilityNotice({ kind }: { kind: NanoNoticeKind }) {
  const vm = useNanoAvailabilityNoticeViewModel();
  if (kind === 'desktop') return <Banner tone="info">{vm.desktopHint}</Banner>;
  return (
    <Banner tone="info">
      <Stack gap={1}>
        <Row gap={2}>
          <Text>{vm.enableHint}</Text>
          <Button variant="secondary" size="small" onClick={vm.copy}>
            {vm.copyLabel}
          </Button>
        </Row>
        <Text variant="small">
          {vm.copyError ? vm.copyErrorMessage : vm.copied ? vm.copiedMessage : vm.pasteHint}
        </Text>
      </Stack>
    </Banner>
  );
}
