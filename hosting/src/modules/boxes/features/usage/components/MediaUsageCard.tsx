import { Card, Stack } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { Text } from '@design/typography';
import { useMediaUsageCardViewModel } from './MediaUsageCard.viewmodel';

/** Quanto as fotos e os áudios da mudança atual ocupam no Storage. */
export function MediaUsageCard() {
  const vm = useMediaUsageCardViewModel();
  if (!vm.visible) return null;
  return (
    <Card>
      <Stack gap={3}>
        <Text variant="strong">{vm.t.title}</Text>
        {vm.loading && <Loading label={vm.t.loading} />}
        {vm.failed && <Banner tone="error">{vm.t.error}</Banner>}
        {vm.lines.length > 0 && (
          <Stack gap={1}>
            {vm.lines.map((line) => (
              <Text key={line} variant="small">
                {line}
              </Text>
            ))}
          </Stack>
        )}
        {vm.note && <Text variant="small">{vm.note}</Text>}
      </Stack>
    </Card>
  );
}
