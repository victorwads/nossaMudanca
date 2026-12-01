import { useRegisterSW } from 'virtual:pwa-register/react';
import { useTranslation } from '@/shared/i18n';
import { activateAppUpdate } from '@/shared/pwa/appUpdate';

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000;

/** Registra o service worker e avisa quando há uma nova versão esperando para ativar. */
export function useUpdateBannerViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.shell.install);
  const {
    needRefresh: [needRefresh],
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return;
      setInterval(
        () => void registration.update().catch(() => undefined),
        UPDATE_CHECK_INTERVAL_MS,
      );
    },
  });
  return { t, needRefresh, reload: () => void activateAppUpdate().catch(() => undefined) };
}
