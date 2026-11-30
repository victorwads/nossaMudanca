import { Button } from '@design/buttons';
import { Card, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Text } from '@design/typography';
import { useAiStorageCardViewModel } from './AiStorageCard.viewmodel';

/** Armazenamento da busca inteligente: vetores da mudança em cache e o modelo baixado. */
export function AiStorageCard() {
  const vm = useAiStorageCardViewModel();
  if (!vm.visible) return null;
  return (
    <Card>
      <Stack gap={3}>
        <Text variant="strong">{vm.t.storageTitle}</Text>
        <Stack gap={1}>
          {vm.lines.map((line) => (
            <Text key={line} variant="small">
              {line}
            </Text>
          ))}
        </Stack>
        {vm.feedback && <Banner tone="info">{vm.feedback}</Banner>}
        {vm.canDelete && (
          <Button variant="secondary" block onClick={vm.deleteModel}>
            {vm.t.deleteModel}
          </Button>
        )}
      </Stack>
    </Card>
  );
}
