import { Button } from '@design/buttons';
import { Card, Screen, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Form, TextField } from '@design/forms';
import { usePhoneLoginViewModel } from './PhoneLogin.viewmodel';

/** Login por telefone, sem link na UI: acesso de agentes de teste (ver phoneAuthService). */
export function PhoneLoginPage() {
  const vm = usePhoneLoginViewModel();
  return (
    <Screen title={vm.t.phoneTitle}>
      <Card>
        <Form onSubmit={vm.codeSent ? vm.confirm : vm.sendCode}>
          <Stack gap={4}>
            {vm.error && <Banner tone="error">{vm.error}</Banner>}
            <TextField label={vm.t.phoneLabel} value={vm.phone} onChange={vm.setPhone} autoFocus />
            {vm.codeSent && (
              <TextField
                label={vm.t.codeLabel}
                value={vm.code}
                onChange={vm.setCode}
                inputMode="numeric"
                autoFocus
              />
            )}
            <Button size="large" block type="submit" disabled={vm.busy}>
              {vm.busy ? vm.t.signingIn : vm.codeSent ? vm.t.confirmCode : vm.t.sendCode}
            </Button>
          </Stack>
        </Form>
      </Card>
    </Screen>
  );
}
