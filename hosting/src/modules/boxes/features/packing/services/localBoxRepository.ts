import { createBox, nextBoxSequence, type Box } from '../models/box';
import { sortBoxes, type BoxRepository } from './boxRepository';

export const LOCAL_BOXES_KEY = 'nossaMudanca.boxes.v1';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

interface StoredBoxes {
  version: 1;
  lastSequence: number;
  boxes: Box[];
}

/** Repositório no navegador, usado enquanto o Firebase não está configurado. */
export function createLocalBoxRepository(
  storage: KeyValueStorage,
  now: () => string = () => new Date().toISOString(),
  key: string = LOCAL_BOXES_KEY,
): BoxRepository {
  function read(): StoredBoxes {
    const raw = storage.getItem(key);
    if (!raw) return { version: 1, lastSequence: 0, boxes: [] };
    const parsed = JSON.parse(raw) as Partial<StoredBoxes>;
    return { version: 1, lastSequence: parsed.lastSequence ?? 0, boxes: parsed.boxes ?? [] };
  }

  function write(data: StoredBoxes) {
    storage.setItem(key, JSON.stringify(data));
  }

  /** Executa a operação síncrona e expõe o resultado como Promise (mesmo contrato do Firestore). */
  function run<T>(operation: () => T): Promise<T> {
    try {
      return Promise.resolve(operation());
    } catch (error) {
      return Promise.reject(error instanceof Error ? error : new Error(String(error)));
    }
  }

  return {
    list: () => run(() => sortBoxes(read().boxes)),
    get: (code) => run(() => read().boxes.find((box) => box.code === code) ?? null),
    create: (dimensions = null) =>
      run(() => {
        const data = read();
        const sequence = Math.max(data.lastSequence, nextBoxSequence(data.boxes) - 1) + 1;
        const box = createBox(sequence, now(), dimensions);
        write({ ...data, lastSequence: sequence, boxes: [...data.boxes, box] });
        return box;
      }),
    save: (box) =>
      run(() => {
        const data = read();
        const exists = data.boxes.some((candidate) => candidate.code === box.code);
        const boxes = exists
          ? data.boxes.map((candidate) => (candidate.code === box.code ? box : candidate))
          : [...data.boxes, box];
        write({ ...data, boxes, lastSequence: Math.max(data.lastSequence, box.sequence) });
      }),
    remove: (code) =>
      run(() => {
        const data = read();
        write({ ...data, boxes: data.boxes.filter((box) => box.code !== code) });
      }),
  };
}
