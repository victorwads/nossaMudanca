import type { MemberProfile, Move, MoveDetails, MoveDraft } from '../models/move';

export interface MoveRepository {
  /** Mudanças em que o usuário está em `members`. */
  listMine(): Promise<Move[]>;
  create(draft: MoveDraft, creator: MemberProfile): Promise<Move>;
  updateDetails(moveId: string, details: MoveDetails): Promise<void>;
  /** Adiciona o UID; o nome (opcional) é provisório até o membro abrir a mudança. */
  addMember(moveId: string, uid: string, name: string | null): Promise<void>;
  saveProfile(moveId: string, uid: string, profile: MemberProfile): Promise<void>;
}
