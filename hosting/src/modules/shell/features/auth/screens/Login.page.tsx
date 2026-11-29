import { Button } from '@design/buttons';
import { Card, Screen, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Text } from '@design/typography';
import { useLoginViewModel } from './Login.viewmodel';

export function LoginPage() {
  const vm = useLoginViewModel();
  return (
    <Screen title={vm.t.title}>
      <Card>
        <Stack gap={4}>
          <Text variant="muted">{vm.t.description}</Text>
          {vm.error && <Banner tone="error">{vm.error}</Banner>}
          <Button size="large" block onClick={vm.signIn} disabled={vm.signingIn}>
            {vm.signingIn ? vm.t.signingIn : vm.t.signIn}
          </Button>
        </Stack>
      </Card>
    </Screen>
  );
}
