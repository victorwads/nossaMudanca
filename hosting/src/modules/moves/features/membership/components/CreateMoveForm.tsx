import { Button } from '@design/buttons';
import { Form, TextField } from '@design/forms';
import { useCreateMoveViewModel } from '../screens/CreateMove.viewmodel';

export function CreateMoveForm({ onCreated }: { onCreated: () => void }) {
  const vm = useCreateMoveViewModel(onCreated);
  return (
    <Form onSubmit={vm.submit}>
      <TextField label={vm.t.name} value={vm.name} onChange={vm.setName} error={vm.error} />
      <Button type="submit" block disabled={vm.saving}>
        {vm.saving ? vm.t.creating : vm.t.submit}
      </Button>
    </Form>
  );
}
