import { Button } from '@design/buttons';
import { Row } from '@design/containers';
import { Banner } from '@design/feedback';
import { Text } from '@design/typography';
import { useUpdateBannerViewModel } from './UpdateBanner.viewmodel';

/** Aviso de nova versão: recarrega só quando a pessoa pedir, sem perder o que está fazendo. */
export function UpdateBanner() {
  const vm = useUpdateBannerViewModel();
  if (!vm.needRefresh) return null;
  return (
    <Banner tone="warning">
      <Row justify="between" gap={2}>
        <Text>{vm.t.updateAvailable}</Text>
        <Button size="small" onClick={vm.reload}>
          {vm.t.reload}
        </Button>
      </Row>
    </Banner>
  );
}
