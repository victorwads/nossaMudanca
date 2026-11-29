import { createBox, nextBoxSequence, type Box } from '../models/box';
import { sortBoxes, type BoxRepository } from './boxRepository';

export const LOCAL_BOXES_KEY = 'nossaMudanca.boxes.v1';

type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

/** Formato salvo; campos novos podem faltar em dados antigos. */
type StoredBox = Omit<
  Box,
  | 'name'
  | 'photoCount'
  | 'audioCount'
  | 'aiReviewStatus'
  | 'aiReviewChangedAt'
  | 'closed'
  | 'parentBoxCode'
  | 'items'
  | 'contributors'
  | 'fragile'
  | 'fragileNote'
> & {
  contributors?: string[];
  fragile?: boolean;
  fragileNote?: string;
  name?: string;
  parentBoxCode?: string | null;
  aiReviewStatus?: Box['aiReviewStatus'];
  closed?: Box['closed'];
  aiReviewChangedAt?: Box['aiReviewChangedAt'];
  photoCount?: number;
  audioCount?: number;
  items: (Omit<Box['items'][number], 'description' | 'photoCount' | 'createdAt'> &
    Partial<Pick<Box['items'][number], 'description' | 'photoCount' | 'createdAt'>>)[];
};

interface StoredBoxes {
  version: 1;
  lastSequence: number;
  boxes: StoredBox[];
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

  function save(box: Box) {
    return run(() => {
      const data = read();
      const exists = data.boxes.some((candidate) => candidate.code === box.code);
      const boxes = exists
        ? data.boxes.map((candidate) => (candidate.code === box.code ? box : candidate))
        : [...data.boxes, box];
      write({ ...data, boxes, lastSequence: Math.max(data.lastSequence, box.sequence) });
    });
  }

  /** Caixas salvas antes de itens terem descrição/fotos. */
  const upgrade = (box: StoredBox): Box => ({
    ...box,
    name: box.name ?? '',
    parentBoxCode: box.parentBoxCode ?? null,
    photoCount: box.photoCount ?? 0,
    audioCount: box.audioCount ?? 0,
    aiReviewStatus: box.aiReviewStatus ?? null,
    closed: box.closed ?? null,
    contributors: box.contributors ?? [],
    fragile: box.fragile ?? false,
    fragileNote: box.fragileNote ?? '',
    aiReviewChangedAt: box.aiReviewChangedAt ?? null,
    items: box.items.map((item) => ({
      ...item,
      description: item.description ?? '',
      photoCount: item.photoCount ?? 0,
      createdAt: item.createdAt ?? box.createdAt,
    })),
  });

  return {
    list: () => run(() => sortBoxes(read().boxes.map(upgrade))),
    get: (code) =>
      run(() => {
        const box = read().boxes.find((candidate) => candidate.code === code);
        return box ? upgrade(box) : null;
      }),
    create: (dimensions = null) =>
      run(() => {
        const data = read();
        const sequence = Math.max(data.lastSequence, nextBoxSequence(data.boxes) - 1) + 1;
        const box = createBox(sequence, now(), dimensions);
        write({ ...data, lastSequence: sequence, boxes: [...data.boxes, box] });
        return box;
      }),
    saveBox: save,
    saveItem: (box) => save(box),
    removeItem: (box) => save(box),
    remove: (code) =>
      run(() => {
        const data = read();
        write({ ...data, boxes: data.boxes.filter((box) => box.code !== code) });
      }),
  };
}
