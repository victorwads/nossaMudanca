import type { NavItem, PhaseTileItem } from '@design/navigation';

/** Contribuição explícita de um módulo para a navegação e para a tela de fases do shell. */
/** Atalho destacado na tela inicial (ex.: trocar ou criar mudança). */
export interface HomeShortcut {
  id: string;
  title: string;
  description: string;
  to: string;
  actionLabel: string;
}

export interface ModuleNavigation {
  item?: NavItem;
  phase?: PhaseTileItem;
  shortcut?: HomeShortcut;
}
