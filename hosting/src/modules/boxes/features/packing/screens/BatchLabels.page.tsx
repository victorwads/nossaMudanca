import { Button } from '@design/buttons';
import { Screen, Stack } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { LabelPrintPanel } from '@/modules/labels';
import { useTranslation } from '@/shared/i18n';
import { useBatchLabelsViewModel } from './BatchLabels.viewmodel';

export function BatchLabelsPage() {
  const vm = useBatchLabelsViewModel();
  const { scoped: commons } = useTranslation((translation) => translation.commons);
  return (
    <Screen title={vm.t.title} subtitle={vm.subtitle} back={vm.back}>
      {vm.status === 'loading' && <Loading label={vm.t.loading} />}
      {vm.status === 'error' && (
        <Banner tone="error">
          <Stack gap={2}>
            {vm.t.loadError}
            <Button variant="secondary" size="small" onClick={vm.retry}>
              {commons.retry}
            </Button>
          </Stack>
        </Banner>
      )}
      {vm.status === 'ready' && vm.onlyFragile.available && (
        <Button
          variant={vm.onlyFragile.active ? 'primary' : 'secondary'}
          block
          onClick={vm.onlyFragile.toggle}
        >
          {vm.onlyFragile.label}
        </Button>
      )}
      {vm.labelSaveError && <Banner tone="error">{vm.t.labelSaveError}</Banner>}
      {vm.status === 'ready' && (
        <LabelPrintPanel
          sources={vm.labelSources}
          previewLimit={0}
          onBoxPrinted={vm.onBoxPrinted}
        />
      )}
    </Screen>
  );
}
