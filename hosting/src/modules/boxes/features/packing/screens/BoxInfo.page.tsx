import { Button } from '@design/buttons';
import { Card, Row, Section, Stack } from '@design/containers';
import { Form, IconToggle, SelectField, TextField } from '@design/forms';
import { Text } from '@design/typography';
import { useBoxInfoViewModel } from './BoxInfo.viewmodel';

export function BoxInfoPage() {
  const vm = useBoxInfoViewModel();
  return (
    <Stack gap={4}>
      <IconToggle
        checked={vm.closed}
        onChange={vm.setClosed}
        checkedLabel={vm.t.closedOn}
        uncheckedLabel={vm.t.closedOff}
        description={vm.closedSummary}
      />
      <Section title={vm.t.generalTitle}>
        <TextField
          label={vm.t.name}
          placeholder={vm.t.namePlaceholder}
          value={vm.name}
          onChange={vm.setName}
          onBlur={vm.commitName}
        />
        <TextField
          label={vm.t.category}
          placeholder={vm.t.categoryPlaceholder}
          value={vm.category}
          onChange={vm.setCategory}
          onBlur={vm.commitCategory}
        />
        <SelectField
          label={vm.parentLabel}
          value={vm.parentValue}
          options={vm.parentOptions}
          onChange={vm.changeParent}
        />
        {vm.parentError && <Text variant="small">{vm.parentError}</Text>}
        <Card>
          {vm.summary.map((line) => (
            <Text key={line} variant="small">
              {line}
            </Text>
          ))}
        </Card>
      </Section>

      <Section title={vm.t.dimensionsTitle}>
        {vm.dimensionsSummary && <Text variant="muted">{vm.dimensionsSummary}</Text>}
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
    </Stack>
  );
}
