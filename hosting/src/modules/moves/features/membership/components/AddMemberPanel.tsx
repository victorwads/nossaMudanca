import { Button } from '@design/buttons';
import { CameraQrScanner } from '@design/camera';
import { Card, Row, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Form, TextField } from '@design/forms';
import { Text } from '@design/typography';
import { useAddMemberViewModel, type AddMemberPanelOptions } from './AddMemberPanel.viewmodel';

/** Adicionar membro escaneando o QR de convite ou colando o ID. */
export function AddMemberPanel(props: AddMemberPanelOptions) {
  const vm = useAddMemberViewModel(props);
  return (
    <Stack gap={3}>
      {vm.mode === 'idle' && (
        <Row gap={2}>
          <Button variant="secondary" onClick={vm.openScan}>
            {vm.t.addByScan}
          </Button>
          <Button variant="secondary" onClick={vm.openPaste}>
            {vm.t.addByPaste}
          </Button>
        </Row>
      )}
      {vm.mode === 'scan' && (
        <Card>
          <Stack gap={3}>
            <Text variant="small">{vm.t.scanHelp}</Text>
            <CameraQrScanner
              onDetected={vm.onDetected}
              onError={vm.onScanError}
              label={vm.t.scanLabel}
              cameraLabel={vm.t.scanCamera}
              cameraName={vm.t.scanCameraName}
            />
            <Button variant="ghost" onClick={vm.cancel}>
              {vm.t.cancel}
            </Button>
          </Stack>
        </Card>
      )}
      {vm.mode === 'paste' && (
        <Card>
          <Form onSubmit={vm.submitPaste}>
            <TextField
              label={vm.t.memberUid}
              placeholder={vm.t.memberUidPlaceholder}
              value={vm.uid}
              onChange={vm.setUid}
              autoFocus
            />
            <TextField
              label={vm.t.memberName}
              placeholder={vm.t.memberNamePlaceholder}
              value={vm.name}
              onChange={vm.setName}
            />
            <Row gap={2}>
              <Button type="submit" disabled={vm.busy}>
                {vm.t.addMember}
              </Button>
              <Button variant="ghost" onClick={vm.cancel}>
                {vm.t.cancel}
              </Button>
            </Row>
          </Form>
        </Card>
      )}
      {vm.error && <Banner tone="error">{vm.error}</Banner>}
    </Stack>
  );
}
