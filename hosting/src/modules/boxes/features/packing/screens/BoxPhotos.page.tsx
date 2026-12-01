import { Section } from '@design/containers';
import { Text } from '@design/typography';
import { PhotoSection } from '../../photos/components/PhotoSection';
import { useBoxPhotosViewModel } from './BoxPhotos.viewmodel';

export function BoxPhotosPage() {
  const vm = useBoxPhotosViewModel();
  return (
    <Section title={vm.title}>
      <Text variant="muted">{vm.hint}</Text>
      <PhotoSection
        target={vm.target}
        onCountChange={vm.setCount}
        locked={vm.locked}
        onReopen={vm.reopen}
      />
    </Section>
  );
}
