const WORKER_STATE_TIMEOUT_MS = 30_000;

export function getAppRegistration(): Promise<ServiceWorkerRegistration | undefined> {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return Promise.resolve(undefined);
  return navigator.serviceWorker.getRegistration();
}

function waitForWorkerState(
  worker: ServiceWorker,
  reached: (state: ServiceWorkerState) => boolean,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => finish(new Error('Service worker state timed out')),
      WORKER_STATE_TIMEOUT_MS,
    );
    function finish(error?: Error) {
      clearTimeout(timeout);
      worker.removeEventListener('statechange', onStateChange);
      if (error) reject(error);
      else resolve();
    }
    function onStateChange() {
      if (worker.state === 'redundant') finish(new Error('Service worker became redundant'));
      else if (reached(worker.state)) finish();
    }
    worker.addEventListener('statechange', onStateChange);
    onStateChange();
  });
}

export async function hasAppUpdate(registration: ServiceWorkerRegistration): Promise<boolean> {
  if (registration.waiting) return true;
  await registration.update();
  // A verificação da rede pode terminar antes de o Workbox concluir o precache.
  if (registration.installing) {
    await waitForWorkerState(
      registration.installing,
      (state) => state === 'installed' || state === 'activating' || state === 'activated',
    );
  }
  return Boolean(registration.waiting);
}

/** Fluxo compartilhado: ativa a versão em espera antes de recarregar a aba que pediu. */
export async function activateAppUpdate() {
  const registration = await getAppRegistration();
  if (!registration) throw new Error('Service worker registration unavailable');
  const waiting = registration.waiting;
  if (waiting) {
    waiting.postMessage({ type: 'SKIP_WAITING' });
    await waitForWorkerState(waiting, (state) => state === 'activated');
  }
  // Se outra aba já ativou a atualização, basta recarregar a versão local.
  window.location.reload();
}
