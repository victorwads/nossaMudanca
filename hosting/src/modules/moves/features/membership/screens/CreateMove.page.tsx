import { Button } from '@design/buttons';
import { Card, Screen } from '@design/containers';
import { Banner } from '@design/feedback';
import { Form, TextField } from '@design/forms';
import { Text } from '@design/typography';
import { useCreateMoveViewModel } from './CreateMove.viewmodel';

/** Primeira mudança: exibida quando o usuário ainda não participa de nenhuma. */
export function CreateMovePage() {
  const vm = useCreateMoveViewModel();
  return (
    <Screen title={vm.t.title}>
      <Card>
        <Form onSubmit={vm.submit}>
          <Text variant="muted">{vm.t.description}</Text>
          <TextField label={vm.t.name} value={vm.name} onChange={vm.setName} error={vm.error} />
          <Button type="submit" size="large" block disabled={vm.saving}>
            {vm.saving ? vm.t.creating : vm.t.submit}
          </Button>
        </Form>
      </Card>
      {vm.error && <Banner tone="error">{vm.error}</Banner>}
    </Screen>
  );
}
