import { ButtonLink, Button } from '@design/buttons';
import { Card, Row, Section, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { QuantityStepper, TextField } from '@design/forms';
import { Text, Title } from '@design/typography';
import { PhotoSection } from '../../photos/components/PhotoSection';
import { useItemDetailViewModel } from './ItemDetail.viewmodel';

export function ItemDetailPage() {
  const vm = useItemDetailViewModel();
  const back = (
    <ButtonLink to={vm.back.to} variant="ghost" size="small">
      ← {vm.back.label}
    </ButtonLink>
  );
  if (!vm.found) {
    return (
      <Stack gap={3}>
        {back}
        <Banner tone="error">{vm.t.notFound}</Banner>
      </Stack>
    );
  }
  return (
    <Stack gap={4}>
      <Row gap={2}>
        {back}
        <Title level={2}>{vm.title}</Title>
      </Row>

      <Section title={vm.photosTitle}>
        <PhotoSection
          target={vm.photoTarget}
          onCountChange={vm.setPhotoCount}
          locked={vm.photosLocked}
          onReopen={vm.reopenBox}
        />
      </Section>

      <Section title={vm.t.dataTitle}>
        <Card>
          <Stack gap={3}>
            <TextField
              label={vm.t.name}
              value={vm.name}
              onChange={vm.setName}
              onBlur={vm.commitName}
            />
            {vm.nameError && <Text variant="small">{vm.nameError}</Text>}
            <Row gap={2}>
              <Text variant="strong">{vm.t.quantity}</Text>
              <QuantityStepper
                value={vm.quantity}
                onDecrease={vm.decrease}
                onIncrease={vm.increase}
                decreaseLabel={vm.decreaseLabel}
                increaseLabel={vm.increaseLabel}
              />
            </Row>
            <TextField
              label={vm.t.description}
              placeholder={vm.t.descriptionPlaceholder}
              value={vm.description}
              onChange={vm.setDescription}
              onBlur={vm.commitDescription}
            />
          </Stack>
        </Card>
      </Section>

      <Button variant="danger" onClick={vm.remove}>
        {vm.t.remove}
      </Button>
    </Stack>
  );
}
