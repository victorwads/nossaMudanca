/** Evento não padronizado do Chrome/Android que permite abrir o diálogo de instalação. */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/** O que oferecer: nada, o botão nativo de instalação ou a dica manual do iOS. */
export type InstallOffer = 'none' | 'prompt' | 'iosHint';

export interface InstallOfferInput {
  standalone: boolean;
  ios: boolean;
  canPrompt: boolean;
  dismissed: boolean;
}

export function resolveInstallOffer({
  standalone,
  ios,
  canPrompt,
  dismissed,
}: InstallOfferInput): InstallOffer {
  if (standalone || dismissed) return 'none';
  if (canPrompt) return 'prompt';
  return ios ? 'iosHint' : 'none';
}
