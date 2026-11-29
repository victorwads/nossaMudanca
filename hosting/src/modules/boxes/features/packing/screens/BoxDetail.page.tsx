import { Button } from '@design/buttons';
import { Card, Row, Screen, Section } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { Form, QuantityStepper, TextField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Sheet } from '@design/overlays';
import { Code, Text } from '@design/typography';
import { LabelPrintPanel } from '@/modules/labels';
import { useTranslation } from '@/shared/i18n';
import { PhotoSection } from '../../photos/components/PhotoSection';
import { useBoxDetailViewModel } from './BoxDetail.viewmodel';

export function BoxDetailPage() {
  const vm = useBoxDetailViewModel();
  const { scoped: commons } = useTranslation((translation) => translation.commons);
  const back = { to: vm.backTo, label: vm.t.back };

  if (vm.status === 'loading') return <Loading label={vm.t.loading} />;
  if (vm.status !== 'ready' || !vm.box) {
    return (
      <Screen title={<Code>{vm.code}</Code>} back={back}>
        <Banner tone="error">{vm.status === 'notFound' ? vm.t.notFound : vm.t.saveError}</Banner>
        {vm.status === 'error' && (
          <Button variant="secondary" onClick={vm.retry}>
            {commons.retry}
          </Button>
        )}
      </Screen>
    );
  }

  return (
    <Screen title={<Code>{vm.box.code}</Code>} subtitle={vm.dimensionsSummary} back={back}>
      {vm.saveError && <Banner tone="error">{vm.saveError}</Banner>}

      <Section title={vm.itemsTitle}>
        <Card>
          <Form onSubmit={vm.submitItem}>
            <Row gap={2} wrap={false}>
              <TextField
                label={vm.t.itemName}
                placeholder={vm.t.itemNamePlaceholder}
                value={vm.itemName}
                onChange={vm.setItemName}
                focusToken={vm.itemFocusToken}
                autoFocus
              />
              <TextField
                compact
                type="number"
                inputMode="numeric"
                label={vm.t.quantity}
                value={vm.itemQuantity}
                onChange={vm.setItemQuantity}
              />
            </Row>
            {vm.itemError && <Text variant="small">{vm.itemError}</Text>}
            <Button type="submit" block>
              {vm.t.addItem}
            </Button>
          </Form>
        </Card>
        {vm.items.length === 0 ? (
          <Text variant="muted">{vm.t.noItems}</Text>
        ) : (
          <List>
            {vm.items.map((item) => (
              <ListItem
                key={item.id}
                title={item.name}
                subtitle={item.subtitle}
                onSelect={item.open}
                trailing={
                  <>
                    <QuantityStepper
                      value={item.quantity}
                      onDecrease={item.decrease}
                      onIncrease={item.increase}
                      decreaseLabel={item.decreaseLabel}
                      increaseLabel={item.increaseLabel}
                    />
                    <Button
                      variant="danger"
                      size="icon"
                      onClick={item.remove}
                      accessibleLabel={item.removeLabel}
                    >
                      ×
                    </Button>
                  </>
                }
              />
            ))}
          </List>
        )}
      </Section>

      <Sheet
        open={vm.openItem !== null}
        onClose={vm.closeItem}
        title={vm.openItem?.name}
        closeLabel={vm.t.close}
      >
        {vm.openItem && vm.itemPhotoTarget && (
          <>
            <TextField
              label={vm.t.itemDescription}
              placeholder={vm.t.itemDescriptionPlaceholder}
              value={vm.openItem.description}
              onChange={vm.setItemDescription}
              onBlur={vm.saveItemDescription}
            />
            <PhotoSection
              key={vm.openItem.id}
              target={vm.itemPhotoTarget}
              onCountChange={vm.setItemPhotoCount}
            />
          </>
        )}
      </Sheet>

      {vm.photoTarget && (
        <Section title={vm.photosTitle}>
          <PhotoSection target={vm.photoTarget} onCountChange={vm.setBoxPhotoCount} />
        </Section>
      )}

      <Section title={vm.t.labelTitle}>
        <LabelPrintPanel sources={vm.labelSources} />
      </Section>

      <Section title={vm.t.category}>
        <TextField
          label={vm.t.category}
          placeholder={vm.t.categoryPlaceholder}
          value={vm.category}
          onChange={vm.setCategory}
          onBlur={vm.commitCategory}
        />
      </Section>

      <Section title={vm.t.dimensionsTitle}>
        <Form onSubmit={vm.saveDimensions}>
          <Row gap={2} wrap={false}>
            <TextField
              label={vm.t.width}
              type="number"
              inputMode="decimal"
              value={vm.dimensions.width}
              onChange={vm.setWidth}
            />
            <TextField
              label={vm.t.height}
              type="number"
              inputMode="decimal"
              value={vm.dimensions.height}
              onChange={vm.setHeight}
            />
            <TextField
              label={vm.t.depth}
              type="number"
              inputMode="decimal"
              value={vm.dimensions.depth}
              onChange={vm.setDepth}
            />
          </Row>
          {vm.dimensionsError && <Text variant="small">{vm.dimensionsError}</Text>}
          <Row gap={2}>
            <Button type="submit" variant="secondary">
              {vm.t.saveDimensions}
            </Button>
            <Button variant="ghost" onClick={vm.clearDimensions}>
              {vm.t.clearDimensions}
            </Button>
          </Row>
        </Form>
      </Section>

      <Button variant="danger" onClick={vm.deleteBox}>
        {vm.t.deleteBox}
      </Button>
    </Screen>
  );
}
