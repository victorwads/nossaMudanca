import { createContext, useContext } from 'react';
import type { Move, MoveDetails, MoveDraft } from '../models/move';

export interface MoveContextValue {
  status: 'loading' | 'error' | 'ready';
  /** UID da sessão (ou `local`). */
  userId: string | null;
  local: boolean;
  moves: Move[];
  current: Move | null;
  select: (moveId: string) => void;
  create: (draft: MoveDraft) => Promise<Move>;
  updateDetails: (details: MoveDetails) => Promise<void>;
  addMember: (uid: string, name: string | null) => Promise<void>;
  reload: () => void;
}

export const MoveContext = createContext<MoveContextValue | null>(null);

export function useMoves(): MoveContextValue {
  const value = useContext(MoveContext);
  if (!value) throw new Error('useMoves deve ser usado dentro de MoveProvider.');
  return value;
}

/** Mudança atual; disponível nas rotas protegidas por RequireMove. */
export function useCurrentMove(): Move {
  const { current } = useMoves();
  if (!current) throw new Error('Nenhuma mudança selecionada.');
  return current;
}
