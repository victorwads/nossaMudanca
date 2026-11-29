import type { NavItem, PhaseTileItem } from '@design/navigation';

/** Contribuição explícita de um módulo para a navegação e para a tela de fases do shell. */
export interface ModuleNavigation {
  item?: NavItem;
  phase?: PhaseTileItem;
}
