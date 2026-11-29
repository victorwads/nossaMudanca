export interface Move {
  id: string;
  name: string;
  /** UIDs com acesso à mudança. */
  members: string[];
  createdBy: string;
  createdAt: string;
}

export const LOCAL_MOVE_ID = 'local';

export function normalizeMoveName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export type MemberUidError = 'empty' | 'invalid' | 'duplicate';

/** UIDs do Firebase Auth: 1 a 128 caracteres sem espaços ou barras. */
export function validateMemberUid(move: Pick<Move, 'members'>, uid: string): MemberUidError | null {
  const value = uid.trim();
  if (!value) return 'empty';
  if (value.length > 128 || /[\s/]/.test(value)) return 'invalid';
  if (move.members.includes(value)) return 'duplicate';
  return null;
}

/** Escolhe a mudança atual: a última usada, se ainda acessível; senão a mais recente. */
export function pickCurrentMove(moves: readonly Move[], lastId: string | null): Move | null {
  const last = lastId ? moves.find((move) => move.id === lastId) : undefined;
  if (last) return last;
  return [...moves].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}
