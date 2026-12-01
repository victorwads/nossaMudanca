import { Section, Stack } from '@design/containers';
import { IconToggle } from '@design/forms';
import { LabelPrintPanel } from '@/modules/labels';
import { useBoxLabelViewModel } from './BoxLabel.viewmodel';

export function BoxLabelPage() {
  const vm = useBoxLabelViewModel();
  return (
    <Stack gap={4}>
      <IconToggle
        checked={vm.closed}
        onChange={vm.setClosed}
        checkedLabel={vm.t.closedOn}
        uncheckedLabel={vm.t.closedOff}
        description={vm.closedSummary}
      />
      <Section title={vm.title}>
        <LabelPrintPanel sources={vm.sources} onBoxPrinted={vm.onBoxPrinted} />
      </Section>
    </Stack>
  );
}
