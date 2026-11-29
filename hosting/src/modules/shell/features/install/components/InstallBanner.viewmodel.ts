import { useState, useSyncExternalStore } from 'react';
import { currentPlatform, isIos, isStandaloneDisplay } from '@/shared/platform/display';
import { useTranslation } from '@/shared/i18n';
import { resolveInstallOffer } from '../models/installOffer';
import { installDismissStorage } from '../services/installDismissStorage';
import { installPromptService } from '../services/installPromptService';

export function useInstallBannerViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.shell.install);
  const canPrompt = useSyncExternalStore(
    installPromptService.subscribe,
    installPromptService.canPrompt,
    () => false,
  );
  const [dismissed, setDismissed] = useState(installDismissStorage.get);
  const [environment] = useState(() => ({
    standalone: isStandaloneDisplay(),
    ios: isIos(currentPlatform()),
  }));
  const offer = resolveInstallOffer({ ...environment, canPrompt, dismissed });
  return {
    t,
    offer,
    install: () => void installPromptService.prompt(),
    dismiss: () => {
      installDismissStorage.set();
      setDismissed(true);
    },
  };
}
