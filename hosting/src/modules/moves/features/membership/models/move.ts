/** Dados de exibição de um membro (o acesso é decidido somente por `members`). */
export interface MemberProfile {
  name: string;
  photoURL?: string;
}

/** Endereço e horário agendado (datetime-local, ex.: 2025-03-01T09:00); vazios quando não informados. */
export interface MoveLocation {
  address: string;
  scheduledAt: string;
}

export const emptyLocation = (): MoveLocation => ({ address: '', scheduledAt: '' });

/** Dados editáveis da mudança. */
export interface MoveDetails {
  name: string;
  origin: MoveLocation;
  destination: MoveLocation;
}

/** Mudança a criar: detalhes e membros convidados (o criador entra automaticamente). */
export interface MoveDraft extends MoveDetails {
  members: MemberInvite[];
}

export interface Move extends MoveDetails {
  id: string;
  /** UIDs com acesso à mudança. */
  members: string[];
  memberProfiles: Record<string, MemberProfile>;
  createdBy: string;
  createdAt: string;
}

export const LOCAL_MOVE_ID = 'local';

export function normalizeMoveName(name: string): string {
  return name.trim().replace(/\s+/g, ' ');
}

export function normalizeDetails(details: MoveDetails): MoveDetails {
  const location = (value: MoveLocation): MoveLocation => ({
    address: value.address.trim(),
    scheduledAt: value.scheduledAt.trim(),
  });
  return {
    name: normalizeMoveName(details.name),
    origin: location(details.origin),
    destination: location(details.destination),
  };
}

/** Membros e perfis iniciais: criador primeiro, convidados sem duplicatas. */
export function initialMembers(
  creatorUid: string,
  creator: MemberProfile,
  invites: readonly MemberInvite[],
): { members: string[]; memberProfiles: Record<string, MemberProfile> } {
  const members = [creatorUid];
  const memberProfiles: Record<string, MemberProfile> = { [creatorUid]: creator };
  for (const invite of invites) {
    if (members.includes(invite.uid)) continue;
    members.push(invite.uid);
    if (invite.name) memberProfiles[invite.uid] = { name: invite.name };
  }
  return { members, memberProfiles };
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

/** Nome para exibição, com texto alternativo quando vazio. */
export function displayName(name: string | undefined, fallback: string): string {
  return name !== undefined && name.trim() !== '' ? name : fallback;
}

/** O perfil salvo na mudança precisa ser criado ou atualizado? */
export function profileNeedsUpdate(
  move: Pick<Move, 'memberProfiles'>,
  uid: string,
  profile: MemberProfile,
): boolean {
  const saved = move.memberProfiles[uid];
  return saved?.name !== profile.name || saved.photoURL !== profile.photoURL;
}

/** Conteúdo do QR de convite: JSON {uid, name}. Também aceita um UID puro. */
export interface MemberInvite {
  uid: string;
  name: string | null;
}

export function encodeMemberInvite(invite: { uid: string; name: string }): string {
  return JSON.stringify({ uid: invite.uid, name: invite.name });
}

export function parseMemberInvite(text: string): MemberInvite | null {
  const value = text.trim();
  if (!value) return null;
  if (value.startsWith('{')) {
    try {
      const data = JSON.parse(value) as { uid?: unknown; name?: unknown };
      if (typeof data.uid !== 'string' || !data.uid.trim()) return null;
      return {
        uid: data.uid.trim(),
        name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : null,
      };
    } catch {
      return null;
    }
  }
  return /^[^\s/]{1,128}$/.test(value) ? { uid: value, name: null } : null;
}

/** Escolhe a mudança atual: a última usada, se ainda acessível; senão a mais recente. */
export function pickCurrentMove(moves: readonly Move[], lastId: string | null): Move | null {
  const last = lastId ? moves.find((move) => move.id === lastId) : undefined;
  if (last) return last;
  return [...moves].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] ?? null;
}
