import { emptyLocation, LOCAL_MOVE_ID, type Move, type MoveDetails } from '../models/move';
import type { MoveRepository } from './moveRepository';

export const LOCAL_MOVE_KEY = 'nossaMudanca.localMove.v1';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Modo local: uma única mudança no navegador, sem membros remotos. */
export function createLocalMoveRepository(storage: KeyValueStorage): MoveRepository {
  const read = (): Move => {
    const raw = storage.getItem(LOCAL_MOVE_KEY);
    const details: Partial<MoveDetails> = raw ? (JSON.parse(raw) as Partial<MoveDetails>) : {};
    return {
      id: LOCAL_MOVE_ID,
      name: details.name ?? '',
      origin: details.origin ?? emptyLocation(),
      destination: details.destination ?? emptyLocation(),
      members: [LOCAL_MOVE_ID],
      memberProfiles: {},
      createdBy: LOCAL_MOVE_ID,
      createdAt: '',
    };
  };
  const write = ({ name, origin, destination }: MoveDetails) => {
    storage.setItem(LOCAL_MOVE_KEY, JSON.stringify({ name, origin, destination }));
    return Promise.resolve();
  };
  return {
    listMine: () => Promise.resolve([read()]),
    create: (draft) => write(draft).then(read),
    updateDetails: (_moveId, details) => write(details),
    addMember: () => Promise.reject(new Error('Modo local não tem membros.')),
    saveProfile: () => Promise.resolve(),
  };
}
