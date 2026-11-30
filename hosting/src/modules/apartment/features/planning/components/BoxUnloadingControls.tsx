import { Button } from '@design/buttons';
import { Collapsible, Row, Stack } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { SelectField } from '@design/forms';
import { Text } from '@design/typography';
import type PlanningTranslation from '../i18n/base';
import type { useApartmentPlanViewModel } from '../screens/ApartmentPlan.viewmodel';

type Controls = ReturnType<typeof useApartmentPlanViewModel>['unloading'];

export function BoxUnloadingControls({
  vm,
  t,
}: {
  vm: Controls;
  t: PlanningTranslation['unloading'];
}) {
  return (
    <Stack gap={2}>
      {vm.error && (
        <Banner tone="error">
          <Row wrap gap={2}>
            <Text>{t.error}</Text>
            <Button variant="secondary" size="small" onClick={vm.retry}>
              {t.retry}
            </Button>
          </Row>
        </Banner>
      )}
      {vm.unplaced > 0 && <Banner tone="warning">{t.unplaced(vm.unplaced)}</Banner>}
      <Collapsible title={t.title}>
        {vm.rooms.length > 0 ? (
          <SelectField
            label={t.defaultRoom}
            value={vm.defaultValue}
            options={vm.options}
            onChange={vm.setDefault}
          />
        ) : (
          <Text variant="muted">{t.noRooms}</Text>
        )}
        <Text variant="small">{t.description}</Text>
        <Row gap={2} wrap>
          <Button variant="secondary" disabled={!vm.canReflow || vm.busy} onClick={vm.reflow}>
            {t.reflow}
          </Button>
          {vm.busy && <Loading label={t.loading} />}
        </Row>
      </Collapsible>
    </Stack>
  );
}
