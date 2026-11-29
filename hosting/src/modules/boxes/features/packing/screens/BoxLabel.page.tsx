import { Section } from '@design/containers';
import { LabelPrintPanel } from '@/modules/labels';
import { useBoxLabelViewModel } from './BoxLabel.viewmodel';

export function BoxLabelPage() {
  const vm = useBoxLabelViewModel();
  return (
    <Section title={vm.title}>
      <LabelPrintPanel sources={vm.sources} />
    </Section>
  );
}
