import type { Move } from '../models/move';

export interface MoveRepository {
  /** Mudanças em que o usuário está em `members`. */
  listMine(): Promise<Move[]>;
  create(name: string): Promise<Move>;
  addMember(moveId: string, uid: string): Promise<void>;
}
