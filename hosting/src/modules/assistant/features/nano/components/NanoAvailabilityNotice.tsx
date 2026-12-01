import { Button } from '@design/buttons';
import { Row, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Text } from '@design/typography';
import type { NanoNoticeKind } from '../services/nanoModel';
import { useNanoAvailabilityNoticeViewModel } from './NanoAvailabilityNotice.viewmodel';

export function NanoAvailabilityNotice({
  kind,
  embedded = false,
}: {
  kind: NanoNoticeKind;
  embedded?: boolean;
}) {
  const vm = useNanoAvailabilityNoticeViewModel();
  if (kind === 'desktop') {
    return embedded ? null : <Banner tone="info">{vm.desktopHint}</Banner>;
  }
  const content = (
    <Stack gap={1}>
      <Row gap={2}>
        <Text>{vm.enableHint}</Text>
        <Button variant="secondary" size={embedded ? 'medium' : 'small'} onClick={vm.copy}>
          {vm.copyLabel}
        </Button>
      </Row>
      <Text variant="small">
        {vm.copyError ? vm.copyErrorMessage : vm.copied ? vm.copiedMessage : vm.pasteHint}
      </Text>
    </Stack>
  );
  return embedded ? content : <Banner tone="info">{content}</Banner>;
}
