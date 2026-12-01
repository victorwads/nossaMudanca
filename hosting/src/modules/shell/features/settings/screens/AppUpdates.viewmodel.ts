import { useState } from 'react';
import { activateAppUpdate, getAppRegistration, hasAppUpdate } from '@/shared/pwa/appUpdate';
import { useTranslation } from '@/shared/i18n';

export type AppUpdateStatus =
  | 'idle'
  | 'unavailable'
  | 'checking'
  | 'upToDate'
  | 'available'
  | 'offline'
  | 'error'
  | 'applying'
  | 'applyError';

export function createAppUpdatesActions(
  setStatus: (status: AppUpdateStatus) => void,
  {
    getRegistration = getAppRegistration,
    check = hasAppUpdate,
    apply = activateAppUpdate,
    isOnline = () => navigator.onLine,
  } = {},
) {
  return {
    async checkForUpdates() {
      setStatus('checking');
      try {
        const registration = await getRegistration();
        if (!registration) setStatus('unavailable');
        else if (registration.waiting) setStatus('available');
        else if (!isOnline()) setStatus('offline');
        else setStatus((await check(registration)) ? 'available' : 'upToDate');
      } catch {
        setStatus(isOnline() ? 'error' : 'offline');
      }
    },
    async updateNow() {
      setStatus('applying');
      try {
        await apply();
      } catch {
        setStatus('applyError');
      }
    },
  };
}

export function useAppUpdatesViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.shell.settings);
  const [status, setStatus] = useState<AppUpdateStatus>(() =>
    import.meta.env.DEV || !('serviceWorker' in navigator) ? 'unavailable' : 'idle',
  );
  const messages = {
    idle: null,
    unavailable: t.updatesUnavailable,
    checking: t.updatesChecking,
    upToDate: t.updatesCurrent,
    available: t.updatesAvailable,
    offline: t.updatesOffline,
    error: t.updatesError,
    applying: t.updatesApplying,
    applyError: t.updatesApplyError,
  };
  const actions = createAppUpdatesActions(setStatus);
  return {
    versionLabel: t.appBuild(__APP_VERSION__),
    message: messages[status],
    unavailable: status === 'unavailable',
    busy: status === 'checking' || status === 'applying',
    canUpdate: status === 'available' || status === 'applying' || status === 'applyError',
    checkForUpdates: () => void actions.checkForUpdates(),
    updateNow: () => void actions.updateNow(),
  };
}
