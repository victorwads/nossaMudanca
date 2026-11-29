import type { BeforeInstallPromptEvent } from '../models/installOffer';

/**
 * Guarda o `beforeinstallprompt` desde o carregamento do módulo: o evento pode disparar
 * antes de o React montar o banner.
 */
let deferred: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    emit();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    emit();
  });
}

export const installPromptService = {
  subscribe: (listener: () => void): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  canPrompt: (): boolean => deferred !== null,
  /** Abre o diálogo nativo; o evento só pode ser usado uma vez. */
  async prompt(): Promise<void> {
    const event = deferred;
    if (!event) return;
    deferred = null;
    emit();
    await event.prompt();
    await event.userChoice;
  },
};
