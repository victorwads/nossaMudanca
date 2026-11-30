import { Button, ButtonLink } from '@design/buttons';
import {
  Card,
  Collapsible,
  PanelGrid,
  Row,
  Screen,
  Section,
  Stack,
  StatStrip,
} from '@design/containers';
import { Badge, Banner, EmptyState, Loading } from '@design/feedback';
import { TextField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { TabBar } from '@design/navigation';
import { Viewer3D } from '@design/viewer3d';
import { Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import type { TruckTab } from '../paths';
import { useTruckPlanViewModel } from './TruckPlan.viewmodel';

type TruckVM = ReturnType<typeof useTruckPlanViewModel>;

function Dimensions({
  title,
  unit,
  fields,
  commit,
  error,
}: {
  title: string;
  unit: string;
  fields: readonly { label: string; value: string; set: (value: string) => void }[];
  commit: () => void;
  error: string | null;
}) {
  return (
    <Card>
      <Section title={title} actions={<Badge tone="neutral">{unit}</Badge>}>
        <Row wrap={false}>
          {fields.map((field) => (
            <TextField
              key={field.label}
              label={field.label}
              inputMode="decimal"
              value={field.value}
              onChange={field.set}
              onBlur={commit}
            />
          ))}
        </Row>
        {error && <Text variant="small">{error}</Text>}
      </Section>
    </Card>
  );
}

function Configuration({ vm }: { vm: TruckVM }) {
  const { t } = vm;
  return (
    <PanelGrid>
      <Dimensions
        title={t.truck.title}
        unit={t.truckUnit}
        commit={vm.truckFields.commit}
        error={vm.truckFields.error}
        fields={(['length', 'width', 'height'] as const).map((key) => ({
          label: t.truck[key],
          ...vm.truckFields[key],
        }))}
      />
      <Dimensions
        title={t.defaultBox.title}
        unit={t.boxUnit}
        commit={vm.boxFields.commit}
        error={vm.boxFields.error}
        fields={(['width', 'height', 'depth'] as const).map((key) => ({
          label: t.defaultBox[key],
          ...vm.boxFields[key],
        }))}
      />
    </PanelGrid>
  );
}

function Scene({ vm }: { vm: TruckVM }) {
  const { t, result } = vm;
  return (
    <>
      {vm.hasTruckItems && !result && <Text variant="muted">{t.result.notCalculated}</Text>}
      <Viewer3D
        label={t.result.sceneLabel}
        loadingLabel={t.result.sceneLoading}
        unavailableLabel={t.result.sceneUnavailable}
        {...vm.scene}
        selectedId={vm.selectedId}
        onSelect={vm.select}
        height="clamp(290px, 53dvh, 650px)"
      />
      {result?.selected && (
        <Card>
          <Stack gap={1}>
            <Row justify="between">
              <Text variant="strong">{result.selected.title}</Text>
              <Button variant="ghost" onClick={result.clearSelection}>
                {t.selected.clear}
              </Button>
            </Row>
            {result.selected.lines.map((line) => (
              <Text variant="small" key={line}>
                {line}
              </Text>
            ))}
          </Stack>
        </Card>
      )}
    </>
  );
}

function CargoGroup({
  title,
  items,
  hint,
}: {
  title: string;
  items: readonly { id: string; name: string; subtitle?: string }[];
  hint?: string;
}) {
  return (
    <Collapsible title={title} summary={items.length}>
      <Stack gap={2}>
        {hint && <Text variant="muted">{hint}</Text>}
        <List label={title}>
          {items.map((item) => (
            <ListItem key={item.id} title={item.name} subtitle={item.subtitle} />
          ))}
        </List>
      </Stack>
    </Collapsible>
  );
}

function Cargo({ vm }: { vm: TruckVM }) {
  const { t, result } = vm;
  return (
    <PanelGrid>
      <Collapsible title={t.order.title} summary={result?.order.length} defaultOpen>
        {result?.order.length ? (
          <>
            <Text variant="muted">{t.order.description}</Text>
            <List label={t.order.title}>
              {result.order.map((row) => (
                <ListItem
                  key={row.id}
                  leading={<Badge tone="neutral">{row.order}</Badge>}
                  title={row.name}
                  subtitle={row.subtitle}
                  onSelect={row.select}
                  chevron
                />
              ))}
            </List>
          </>
        ) : (
          <Text variant="muted">
            {!vm.hasTruckItems ? t.noTruck : result ? t.noFit : t.result.notCalculated}
          </Text>
        )}
      </Collapsible>
      <Stack>
        {!!result?.unplaced.length && (
          <CargoGroup title={t.unplaced.title} items={result.unplaced} />
        )}
        {vm.car && <CargoGroup title={t.car.title} items={vm.car.items} hint={t.car.hint} />}
        {vm.excluded.length > 0 && <CargoGroup title={t.excluded} items={vm.excluded} />}
      </Stack>
    </PanelGrid>
  );
}

export function TruckPlanPage({ tab }: { tab: TruckTab }) {
  const vm = useTruckPlanViewModel();
  const { scoped: commons } = useTranslation((translation) => translation.commons);
  const { t } = vm;
  return (
    <Screen
      title={t.title}
      actions={
        vm.status === 'ready' &&
        vm.hasTruckItems &&
        tab !== 'configuration' && (
          <Button onClick={vm.calculate} disabled={!vm.canCalculate}>
            {vm.computing ? t.calculating : t.calculate}
          </Button>
        )
      }
    >
      <TabBar items={vm.tabs} label={t.title} />
      {vm.status === 'loading' && <Loading label={t.loading} />}
      {vm.status === 'error' && (
        <Banner tone="error">
          <Row justify="between">
            {t.loadError}
            <Button variant="secondary" onClick={vm.retry}>
              {commons.retry}
            </Button>
          </Row>
        </Banner>
      )}
      {vm.notices.length > 0 && (
        <Banner tone={vm.error ? 'error' : 'warning'}>
          <Row justify="between" wrap={false}>
            <Stack gap={1}>
              {vm.notices.map((line) => (
                <Text key={line} variant="small">
                  {line}
                </Text>
              ))}
            </Stack>
            <Button
              size="icon"
              variant="ghost"
              accessibleLabel={t.dismiss}
              onClick={vm.dismissNotices}
            >
              ×
            </Button>
          </Row>
        </Banner>
      )}
      {vm.status === 'ready' && (
        <>
          {vm.result && tab !== 'configuration' && (
            <StatStrip items={vm.result.stats} label={t.summary} />
          )}
          {tab === 'configuration' ? (
            <Configuration vm={vm} />
          ) : vm.isEmpty && (tab === '3d' || !vm.excluded.length) ? (
            <EmptyState
              icon="🚚"
              title={t.empty.title}
              description={t.empty.description}
              action={
                <Row>
                  <ButtonLink to={vm.links.boxes}>{t.empty.toBoxes}</ButtonLink>
                  <ButtonLink to={vm.links.apartment} variant="secondary">
                    {t.empty.toApartment}
                  </ButtonLink>
                </Row>
              }
            />
          ) : tab === '3d' ? (
            <Scene vm={vm} />
          ) : (
            <Cargo vm={vm} />
          )}
        </>
      )}
    </Screen>
  );
}
