import { Button } from '@design/buttons';
import { Row, Stack } from '@design/containers';
import { QrBox } from '@design/print';
import { Code, Text } from '@design/typography';
import { useMyInviteViewModel } from './MyInviteCard.viewmodel';

/** QR com {uid, name} e o ID copiável, para alguém adicionar você a uma mudança. */
export function MyInviteCard() {
  const vm = useMyInviteViewModel();
  if (!vm.uid || !vm.qr) return null;
  return (
    <Stack gap={3}>
      <Button variant="secondary" block onClick={vm.toggle}>
        {vm.visible ? vm.t.hideQr : vm.t.showQr}
      </Button>
      {vm.visible && (
        <>
          <QrBox matrix={vm.qr} title={vm.t.qrTitle} />
          <Text variant="small">{vm.t.help}</Text>
        </>
      )}
      <Stack gap={1}>
        <Text variant="small">{vm.t.idLabel}</Text>
        <Row gap={2} wrap={false}>
          <Code wrap>{vm.uid}</Code>
          <Button variant="ghost" size="small" onClick={vm.copy}>
            {vm.t.copy}
          </Button>
        </Row>
        {vm.feedback && <Text variant="small">{vm.feedback}</Text>}
      </Stack>
    </Stack>
  );
}
