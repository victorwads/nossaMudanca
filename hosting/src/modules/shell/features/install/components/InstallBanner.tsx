import { Button } from '@design/buttons';
import { Row } from '@design/containers';
import { Banner } from '@design/feedback';
import { Text } from '@design/typography';
import { useInstallBannerViewModel } from './InstallBanner.viewmodel';

/** Oferece instalar o PWA: botão nativo (Android/Chrome) ou dica manual (iOS Safari). */
export function InstallBanner() {
  const vm = useInstallBannerViewModel();
  if (vm.offer === 'none') return null;
  return (
    <Banner tone="info">
      <Row justify="between" gap={2}>
        <Text>{vm.offer === 'prompt' ? vm.t.promptMessage : vm.t.iosHint}</Text>
        <Row gap={2}>
          {vm.offer === 'prompt' && (
            <Button size="small" onClick={vm.install}>
              {vm.t.install}
            </Button>
          )}
          <Button size="small" variant="ghost" onClick={vm.dismiss}>
            {vm.offer === 'prompt' ? vm.t.notNow : vm.t.gotIt}
          </Button>
        </Row>
      </Row>
    </Banner>
  );
}
