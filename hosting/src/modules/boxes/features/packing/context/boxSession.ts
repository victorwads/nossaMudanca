import { useOutletContext } from 'react-router';
import type { Box, BoxItem } from '../models/box';

/** Caixa carregada pela tela de abas e compartilhada com cada aba (via Outlet). */
export interface BoxSession {
  box: Box;
  /** Todas as caixas da mudança (para escolher a caixa mãe); vazio até carregar. */
  boxes: readonly Box[];
  /** Atualiza só a tela (ex.: contadores já persistidos por outro serviço). */
  replace: (update: (box: Box) => Box) => void;
  /** Atualizações otimistas: mostram a mudança e persistem em seguida. */
  commitBox: (next: Box) => void;
  commitItem: (next: Box, itemId: string) => void;
  commitRemoval: (next: Box, itemId: string) => void;
  deleteBox: () => void;
}

export function useBoxSession(): BoxSession {
  return useOutletContext<BoxSession>();
}

export function findItem(box: Box, itemId: string): BoxItem | undefined {
  return box.items.find((item) => item.id === itemId);
}
