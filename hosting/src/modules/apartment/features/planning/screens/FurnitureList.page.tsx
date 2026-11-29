import { Button } from '@design/buttons';
import { Row, Section, Stack } from '@design/containers';
import { Badge, Banner, EmptyState } from '@design/feedback';
import { CheckboxField, Form, SelectField, TextField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Sheet } from '@design/overlays';
import { Text } from '@design/typography';
import { useFurnitureListViewModel } from './FurnitureList.viewmodel';

export function FurnitureListPage() {
  const vm = useFurnitureListViewModel();
  const editor = vm.editor;
  return (
    <Stack gap={4}>
      <Row justify="between">
        <Text variant="strong">{vm.title}</Text>
        <Button variant="primary" size="small" onClick={vm.add}>
          {vm.t.furniture.add}
        </Button>
      </Row>
      {vm.empty && <EmptyState icon="🛋️" title={vm.t.furniture.empty} />}
      {vm.groups.map((group) => (
        <Section key={group.id} title={group.title}>
          <List label={group.label}>
            {group.furniture.map((item) => (
              <ListItem
                key={item.id}
                title={item.name}
                subtitle={
                  <Stack gap={1}>
                    <Text variant="small">{item.dimensions}</Text>
                    {item.warnings.map((warning) => (
                      <Text key={warning} variant="small">
                        {vm.t.furniture.warningLine(warning)}
                      </Text>
                    ))}
                  </Stack>
                }
                trailing={item.goesInTruck && <Badge>{vm.t.furniture.goesInTruck}</Badge>}
                onSelect={item.open}
                chevron
              />
            ))}
          </List>
        </Section>
      ))}

      <Sheet
        open={editor.open}
        onClose={editor.close}
        title={editor.title}
        closeLabel={vm.t.furniture.close}
      >
        <Form onSubmit={editor.save}>
          {editor.warnings.map((warning) => (
            <Banner key={warning} tone="warning">
              {warning}
            </Banner>
          ))}
          <TextField
            label={vm.t.furniture.name}
            placeholder={vm.t.furniture.namePlaceholder}
            value={editor.draft.name}
            onChange={editor.setName}
            autoFocus={editor.creating}
          />
          <Row gap={2} wrap={false}>
            <TextField
              label={vm.t.furniture.width}
              type="number"
              inputMode="decimal"
              value={editor.draft.w}
              onChange={editor.setWidth}
            />
            <TextField
              label={vm.t.furniture.depth}
              type="number"
              inputMode="decimal"
              value={editor.draft.d}
              onChange={editor.setDepth}
            />
            <TextField
              label={vm.t.furniture.height}
              type="number"
              inputMode="decimal"
              value={editor.draft.h}
              onChange={editor.setHeight}
            />
          </Row>
          <SelectField
            label={vm.t.furniture.room}
            value={editor.draft.roomId}
            options={editor.roomOptions}
            onChange={editor.setRoom}
          />
          <CheckboxField
            label={vm.t.furniture.goesInTruckLabel}
            description={vm.t.furniture.goesInTruckDescription}
            checked={editor.draft.goesInTruck}
            onChange={editor.setGoesInTruck}
          />
          {editor.error && <Banner tone="error">{editor.error}</Banner>}
          <Button type="submit" variant="primary" block>
            {vm.t.furniture.save}
          </Button>
          {!editor.creating && (
            <Button variant="danger" block onClick={editor.remove}>
              {vm.t.furniture.remove}
            </Button>
          )}
        </Form>
      </Sheet>
    </Stack>
  );
}
