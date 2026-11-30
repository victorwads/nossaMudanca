import { Outlet } from 'react-router';
import { PLANNER_DOCS_PATH } from '@/modules/shell';
import { Button, ButtonLink } from '@design/buttons';
import { Card, Row, Screen, Stack } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { FileButton } from '@design/forms';
import { TabBar } from '@design/navigation';
import { Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { useApartmentPlanViewModel } from './ApartmentPlan.viewmodel';

export function ApartmentPlanPage() {
  const vm = useApartmentPlanViewModel();
  const { scoped: commons } = useTranslation((translation) => translation.commons);

  const { scoped: docs } = useTranslation((translation) => translation.shell.plannerDocs);
  const guide = (
    <ButtonLink variant="secondary" size="small" to={PLANNER_DOCS_PATH}>
      {docs.link}
    </ButtonLink>
  );

  if (vm.status === 'loading') return <Loading label={vm.t.loading} />;

  if (vm.status === 'error') {
    return (
      <Screen title={vm.t.title}>
        <Banner tone="error">{vm.t.loadError}</Banner>
        <Button variant="secondary" onClick={vm.retry}>
          {commons.retry}
        </Button>
      </Screen>
    );
  }

  if (!vm.session) {
    return (
      <Screen title={vm.t.title} subtitle={vm.subtitle} actions={guide}>
        {vm.saveError && <Banner tone="error">{vm.saveError}</Banner>}
        {vm.storedErrors.length > 0 && (
          <Banner tone="warning">
            <Stack gap={1}>
              <Text variant="strong">{vm.t.setup.storedInvalidTitle}</Text>
              {vm.storedErrors.slice(0, 8).map((error) => (
                <Text key={error} variant="small">
                  {error}
                </Text>
              ))}
            </Stack>
          </Banner>
        )}
        {vm.importErrors.length > 0 && (
          <Banner tone="error">
            <Stack gap={1}>
              <Text variant="strong">{vm.t.setup.importErrorsTitle}</Text>
              {vm.importErrors.map((error) => (
                <Text key={error} variant="small">
                  {error}
                </Text>
              ))}
            </Stack>
          </Banner>
        )}
        {vm.working && <Loading label={vm.t.setup.working} />}
        <Card>
          <Stack gap={2}>
            <Text variant="strong">{vm.t.setup.importTitle}</Text>
            <Text variant="small">{vm.t.setup.importDescription}</Text>
            <FileButton
              accept="application/json,.json"
              onSelect={vm.importFile}
              variant="primary"
              disabled={vm.working}
            >
              {vm.t.setup.importAction}
            </FileButton>
          </Stack>
        </Card>
        <Card>
          <Stack gap={2}>
            <Text variant="strong">{vm.t.setup.templateTitle}</Text>
            <Text variant="small">{vm.t.setup.templateDescription}</Text>
            <Button variant="secondary" block onClick={vm.useTemplate} disabled={vm.working}>
              {vm.t.setup.templateAction}
            </Button>
          </Stack>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title={vm.t.title} subtitle={vm.subtitle} actions={guide}>
      <TabBar items={vm.tabs} label={vm.t.tabsLabel} />
      {vm.saveError && <Banner tone="error">{vm.saveError}</Banner>}
      {vm.importWarnings.length > 0 && (
        <Banner tone="info">
          <Stack gap={1}>
            <Text variant="strong">{vm.t.importWarningsTitle}</Text>
            {vm.importWarnings.map((warning) => (
              <Text key={warning} variant="small">
                {warning}
              </Text>
            ))}
          </Stack>
        </Banner>
      )}
      {vm.warningsSummary && <Banner tone="warning">{vm.warningsSummary}</Banner>}
      <Outlet context={vm.session} />
      <Row gap={2}>
        <Button variant="secondary" size="small" onClick={vm.exportJson}>
          {vm.t.exportJson}
        </Button>
        <Button variant="danger" size="small" onClick={vm.replacePlan}>
          {vm.t.replacePlan}
        </Button>
      </Row>
    </Screen>
  );
}
