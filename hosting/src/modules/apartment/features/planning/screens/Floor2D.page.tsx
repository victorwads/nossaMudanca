import { Button, ButtonLink } from '@design/buttons';
import { Card, Row, Stack } from '@design/containers';
import { Badge, Banner } from '@design/feedback';
import { Plan2D } from '@design/plan2d';
import { Text } from '@design/typography';
import { useFloor2DViewModel } from './Floor2D.viewmodel';

export function Floor2DPage() {
  const vm = useFloor2DViewModel();
  return (
    <Stack gap={3}>
      {vm.focusedRoom && (
        <Banner tone="info">
          <Row justify="between">
            <Text variant="strong">{vm.focusedRoom}</Text>
            <Button size="small" variant="subtle" onClick={vm.clearRoom}>
              {vm.t.plan2d.clearRoom}
            </Button>
          </Row>
        </Banner>
      )}
      <Plan2D
        label={vm.t.plan2d.label}
        rotateLabel={vm.t.plan2d.rotate}
        rooms={vm.rooms}
        items={vm.items}
        selectedId={vm.selectedId}
        onSelect={vm.select}
        onMove={vm.move}
        onRotate={vm.rotate}
        formatArea={vm.t.area}
        height="min(65vh, 560px)"
      />
      {vm.selected ? (
        <Card>
          <Stack gap={2}>
            <Row justify="between">
              <Text variant="strong">{vm.selected.name}</Text>
              {vm.selected.transport !== 'none' && (
                <Badge>{vm.t.furniture.transports[vm.selected.transport]}</Badge>
              )}
            </Row>
            <Text variant="small">{vm.selected.room}</Text>
            <Text variant="small">{vm.selected.dimensions}</Text>
            {vm.selected.warnings.map((warning) => (
              <Banner key={warning} tone="warning">
                {warning}
              </Banner>
            ))}
            <ButtonLink to={vm.selected.editTo} variant="secondary" size="small">
              {vm.selected.editLabel}
            </ButtonLink>
          </Stack>
        </Card>
      ) : (
        <Text variant="muted">{vm.t.plan2d.hint}</Text>
      )}
    </Stack>
  );
}
