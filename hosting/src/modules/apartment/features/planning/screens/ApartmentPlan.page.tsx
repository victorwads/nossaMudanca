import { Outlet } from 'react-router';
import { BoxUnloadingControls } from '../components/BoxUnloadingControls';
import { PLANNER_DOCS_PATH } from '@/modules/shell';
import { Button, ButtonLink } from '@design/buttons';
import { Card, Row, Screen, Stack } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { FileButton } from '@design/forms';
import { Sheet } from '@design/overlays';
import { TabBar } from '@design/navigation';
import { Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { MoveModelImport } from '../components/MoveModelImport';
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

  return (
    <Screen title={vm.t.title} subtitle={vm.subtitle} actions={guide}>
      {vm.session ? (
        <>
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
          <BoxUnloadingControls vm={vm.unloading} t={vm.t.unloading} />
          <Outlet context={vm.session} />
          <Row gap={2} wrap>
            <Button variant="secondary" size="small" onClick={() => vm.setImportOpen(true)}>
              {vm.t.setup.importTitle}
            </Button>
            <Button variant="secondary" size="small" onClick={vm.exportJson}>
              {vm.t.exportJson}
            </Button>
            <Button variant="danger" size="small" onClick={vm.replacePlan}>
              {vm.t.replacePlan}
            </Button>
          </Row>
        </>
      ) : (
        <>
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
          <Card>
            <Button variant="primary" onClick={() => vm.setImportOpen(true)}>
              {vm.t.setup.importTitle}
            </Button>
          </Card>
        </>
      )}
      <Sheet
        open={vm.importOpen}
        onClose={() => vm.setImportOpen(false)}
        title={vm.t.setup.importTitle}
        closeLabel={vm.t.setup.close}
      >
        <Stack gap={3}>
          {vm.modelImport.allowed && (
            <Stack gap={2}>
              <Text variant="small">{vm.t.setup.modelsFirst}</Text>
              <MoveModelImport state={vm.modelImport} />
            </Stack>
          )}
          <Text variant="small">{vm.t.setup.importDescription}</Text>
          <FileButton
            accept="application/json,.json"
            onSelect={vm.importFile}
            variant="primary"
            disabled={vm.working || vm.modelImport.pending}
          >
            {vm.t.setup.importAction}
          </FileButton>
          {vm.working && <Loading label={vm.t.setup.working} />}
          {vm.saveError && <Banner tone="error">{vm.saveError}</Banner>}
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
        </Stack>
      </Sheet>
    </Screen>
  );
}
