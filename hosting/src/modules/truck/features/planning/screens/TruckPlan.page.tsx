import { Button, ButtonLink } from '@design/buttons';
import { Card, Row, SceneLayout, Screen, Section, Stack } from '@design/containers';
import { Badge, Banner, EmptyState, Loading } from '@design/feedback';
import { TextField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Viewer3D } from '@design/viewer3d';
import { Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { useTruckPlanViewModel } from './TruckPlan.viewmodel';

export function TruckPlanPage() {
  const vm = useTruckPlanViewModel();
  const { scoped: commons } = useTranslation((translation) => translation.commons);
  const { t } = vm;
  const calculateButton = (
    <Button onClick={vm.calculate} disabled={!vm.canCalculate}>
      {vm.computing ? t.calculating : t.calculate}
    </Button>
  );

  return (
    <Screen
      title={t.title}
      subtitle={vm.subtitle}
      actions={vm.status === 'ready' && !vm.isEmpty && calculateButton}
    >
      {vm.error && <Banner tone="error">{vm.error}</Banner>}
      {vm.status === 'loading' && <Loading label={t.loading} />}
      {vm.status === 'error' && (
        <Banner tone="error">
          <Stack gap={2}>
            {t.loadError}
            <Button variant="secondary" size="small" onClick={vm.retry}>
              {commons.retry}
            </Button>
          </Stack>
        </Banner>
      )}
      {vm.status === 'ready' && vm.isEmpty && (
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
      )}
      {vm.status === 'ready' && !vm.isEmpty && vm.notices && (
        <>
          {vm.notices.noBoxes && (
            <Banner>
              <Row justify="between">
                {t.empty.noBoxes}
                <ButtonLink to={vm.links.boxes} variant="secondary" size="small">
                  {t.empty.toBoxes}
                </ButtonLink>
              </Row>
            </Banner>
          )}
          {vm.notices.noMeasuredBoxes && (
            <Banner tone="warning">
              <Row justify="between">
                {vm.notices.noMeasuredBoxes}
                <ButtonLink to={vm.links.boxes} variant="secondary" size="small">
                  {t.empty.toBoxes}
                </ButtonLink>
              </Row>
            </Banner>
          )}
          {(vm.notices.noApartmentPlan || vm.notices.noFurnitureInTruck) && (
            <Banner>
              <Row justify="between">
                {vm.notices.noApartmentPlan ? t.empty.noApartmentPlan : t.empty.noFurnitureInTruck}
                <ButtonLink to={vm.links.apartment} variant="secondary" size="small">
                  {t.empty.toApartment}
                </ButtonLink>
              </Row>
            </Banner>
          )}
          <SceneLayout
            controls={
              <>
                <Section title={t.truck.title}>
                  <Stack gap={2}>
                    <Row>
                      {vm.presets.map((preset) => (
                        <Button
                          key={preset.id}
                          size="small"
                          variant={preset.active ? 'primary' : 'secondary'}
                          onClick={preset.choose}
                        >
                          {preset.label}
                        </Button>
                      ))}
                    </Row>
                    <Row>
                      <TextField
                        compact
                        inputMode="decimal"
                        label={t.truck.length}
                        value={vm.truckFields.length.value}
                        onChange={vm.truckFields.length.set}
                        onBlur={vm.truckFields.commit}
                      />
                      <TextField
                        compact
                        inputMode="decimal"
                        label={t.truck.width}
                        value={vm.truckFields.width.value}
                        onChange={vm.truckFields.width.set}
                        onBlur={vm.truckFields.commit}
                      />
                      <TextField
                        compact
                        inputMode="decimal"
                        label={t.truck.height}
                        value={vm.truckFields.height.value}
                        onChange={vm.truckFields.height.set}
                        onBlur={vm.truckFields.commit}
                        error={vm.truckFields.error}
                      />
                    </Row>
                    <Text variant="muted">{vm.truckFields.summary}</Text>
                  </Stack>
                </Section>
                <Section title={t.defaultBox.title}>
                  <Stack gap={2}>
                    <Text variant="muted">{t.defaultBox.description}</Text>
                    <Row>
                      <TextField
                        compact
                        inputMode="decimal"
                        label={t.defaultBox.width}
                        value={vm.boxFields.width.value}
                        onChange={vm.boxFields.width.set}
                        onBlur={vm.boxFields.commit}
                      />
                      <TextField
                        compact
                        inputMode="decimal"
                        label={t.defaultBox.height}
                        value={vm.boxFields.height.value}
                        onChange={vm.boxFields.height.set}
                        onBlur={vm.boxFields.commit}
                      />
                      <TextField
                        compact
                        inputMode="decimal"
                        label={t.defaultBox.depth}
                        value={vm.boxFields.depth.value}
                        onChange={vm.boxFields.depth.set}
                        onBlur={vm.boxFields.commit}
                        error={vm.boxFields.error}
                      />
                    </Row>
                  </Stack>
                </Section>
              </>
            }
            scene={
              <Viewer3D
                label={t.result.sceneLabel}
                loadingLabel={t.result.sceneLoading}
                unavailableLabel={t.result.sceneUnavailable}
                {...vm.scene}
                selectedId={vm.selectedId}
                onSelect={vm.select}
                height="var(--ds-planner-stage-height, 420px)"
              />
            }
            panel={
              <>
                <Text variant="muted">{t.result.sceneHint}</Text>
                {vm.car && (
                  <Section title={t.car.title}>
                    <Stack gap={2}>
                      <Badge>{vm.car.stats}</Badge>
                      <Text variant="muted">{t.car.hint}</Text>
                      <List label={t.car.title}>
                        {vm.car.items.map((item) => (
                          <ListItem key={item.id} title={item.name} />
                        ))}
                      </List>
                    </Stack>
                  </Section>
                )}
                <Section title={t.result.title}>
                  {vm.result ? (
                    <Stack gap={3}>
                      {vm.result.stale && <Banner tone="warning">{t.result.stale}</Banner>}
                      <Row>
                        {vm.result.stats.map((stat) => (
                          <Badge key={stat} tone="neutral">
                            {stat}
                          </Badge>
                        ))}
                      </Row>
                      <Text variant="small">{vm.result.computedAt}</Text>
                      {vm.result.selected && (
                        <Card>
                          <Stack gap={1}>
                            <Row justify="between">
                              <Text variant="strong">{vm.result.selected.title}</Text>
                              <Button
                                variant="ghost"
                                size="small"
                                onClick={vm.result.clearSelection}
                              >
                                {t.selected.clear}
                              </Button>
                            </Row>
                            {vm.result.selected.lines.map((line) => (
                              <Text key={line} variant="small">
                                {line}
                              </Text>
                            ))}
                          </Stack>
                        </Card>
                      )}
                      {vm.result.unplaced.length > 0 && (
                        <Stack gap={2}>
                          <Banner tone="warning">
                            {t.unplaced.warning(vm.result.unplaced.length)}
                          </Banner>
                          <List label={t.unplaced.title}>
                            {vm.result.unplaced.map((item) => (
                              <ListItem
                                key={item.id}
                                leading={<Badge>{t.unplaced.badge}</Badge>}
                                title={item.name}
                                subtitle={item.subtitle}
                              />
                            ))}
                          </List>
                        </Stack>
                      )}
                    </Stack>
                  ) : (
                    <Text variant="muted">{t.result.notCalculated}</Text>
                  )}
                </Section>
                {vm.result && vm.result.order.length > 0 && (
                  <Section title={t.order.title}>
                    <Stack gap={2}>
                      <Text variant="muted">{t.order.description}</Text>
                      <List label={t.order.title}>
                        {vm.result.order.map((row) => (
                          <ListItem
                            key={row.id}
                            leading={<Badge tone="neutral">{row.order}</Badge>}
                            title={row.name}
                            subtitle={row.subtitle}
                            onSelect={row.select}
                            trailing={
                              row.selected ? <Badge>{t.order.selectedBadge}</Badge> : undefined
                            }
                          />
                        ))}
                      </List>
                    </Stack>
                  </Section>
                )}
              </>
            }
          />
        </>
      )}
    </Screen>
  );
}
