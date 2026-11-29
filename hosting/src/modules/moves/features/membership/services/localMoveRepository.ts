import { LOCAL_MOVE_ID, type Move } from '../models/move';
import type { MoveRepository } from './moveRepository';

export const LOCAL_MOVE_NAME_KEY = 'nossaMudanca.localMove.name';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Modo local: uma única mudança no navegador, sem membros remotos. */
export function createLocalMoveRepository(storage: KeyValueStorage): MoveRepository {
  const read = (): Move => ({
    id: LOCAL_MOVE_ID,
    name: storage.getItem(LOCAL_MOVE_NAME_KEY) ?? '',
    members: [LOCAL_MOVE_ID],
    createdBy: LOCAL_MOVE_ID,
    createdAt: '',
  });
  return {
    listMine: () => Promise.resolve([read()]),
    create: (name) => {
      storage.setItem(LOCAL_MOVE_NAME_KEY, name);
      return Promise.resolve(read());
    },
    addMember: () => Promise.reject(new Error('Modo local não tem membros.')),
  };
}
