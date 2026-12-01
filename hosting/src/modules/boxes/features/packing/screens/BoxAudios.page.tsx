import { Section } from '@design/containers';
import { Text } from '@design/typography';
import { AudioSection } from '../../audios/components/AudioSection';
import { useBoxAudiosViewModel } from './BoxAudios.viewmodel';

export function BoxAudiosPage() {
  const vm = useBoxAudiosViewModel();
  return (
    <Section title={vm.title}>
      <Text variant="muted">{vm.hint}</Text>
      <AudioSection
        boxCode={vm.boxCode}
        onCountChange={vm.setCount}
        locked={vm.locked}
        onReopen={vm.reopen}
      />
    </Section>
  );
}
