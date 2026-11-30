import { Button } from '@design/buttons';
import { Card, Row, Section } from '@design/containers';
import { Form, QuantityStepper, TextField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Banner } from '@design/feedback';
import { Text } from '@design/typography';
import { useBoxItemsViewModel } from './BoxItems.viewmodel';

export function BoxItemsPage() {
  const vm = useBoxItemsViewModel();
  return (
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
          {vm.itemError && <Banner tone="error">{vm.itemError}</Banner>}
          <Button type="submit" block>
            {vm.t.addItem}
          </Button>
        </Form>
      </Card>
      {vm.items.length === 0 ? (
        <Text variant="muted">{vm.t.noItems}</Text>
      ) : (
        <>
          <Text variant="small">{vm.t.itemsHint}</Text>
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
        </>
      )}
    </Section>
  );
}
