import type { ReactNode } from 'react';
import { usePreferencesGateViewModel } from './PreferencesGate.viewmodel';

/** Dentro do TranslationProvider: só mostra o app depois de aplicar o idioma salvo. */
export function PreferencesGate({ children }: { children: ReactNode }) {
  const vm = usePreferencesGateViewModel();
  return vm.ready ? children : null;
}
