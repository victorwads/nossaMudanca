import { boxDestinationFields, boxDestinationPatch, goesInTruck } from '@nossa-mudanca/app-tools';
import {
  createBox,
  formatBoxCode,
  nextBoxSequence,
  prefixOf,
  type Box,
  type BoxPrefix,
} from '../models/box';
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
  | 'transport'
> & {
  transport?: Box['transport'];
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
  /** Última sequência CX (formato antigo, antes dos prefixos). */
  lastSequence: number;
  /** Última sequência de CR e CI. */
  sequences?: Partial<Record<BoxPrefix, number>>;
  /** Códigos trocados: antigo -> novo (links antigos abrem a caixa nova). */
  renamed?: Record<string, string>;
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
    return {
      version: 1,
      lastSequence: parsed.lastSequence ?? 0,
      sequences: parsed.sequences ?? {},
      renamed: parsed.renamed ?? {},
      boxes: parsed.boxes ?? [],
    };
  }

  const lastOf = (data: StoredBoxes, prefix: BoxPrefix) =>
    prefix === 'CX' ? data.lastSequence : (data.sequences?.[prefix] ?? 0);

  /** Próxima sequência livre do prefixo (contador ou maior código salvo, o que for maior). */
  function nextSequence(data: StoredBoxes, prefix: BoxPrefix) {
    const used = new Set([
      ...data.boxes.map((box) => box.code),
      ...Object.keys(data.renamed ?? {}),
    ]);
    let sequence = Math.max(lastOf(data, prefix), nextBoxSequence(data.boxes, prefix) - 1) + 1;
    while (used.has(formatBoxCode(sequence, prefix))) sequence += 1;
    return sequence;
  }

  function withSequence(data: StoredBoxes, prefix: BoxPrefix, sequence: number): StoredBoxes {
    return prefix === 'CX'
      ? { ...data, lastSequence: sequence }
      : { ...data, sequences: { ...data.sequences, [prefix]: sequence } };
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
      const existing = data.boxes.find((candidate) => candidate.code === box.code);
      const {
        placement: _placement,
        destinationRoomId: _destination,
        labeledAt: _labeled,
        ...fields
      } = box;
      const updated = existing
        ? { ...fields, ...boxDestinationFields(existing), labeledAt: existing.labeledAt }
        : box;
      const boxes = existing
        ? data.boxes.map((candidate) => (candidate.code === box.code ? updated : candidate))
        : [...data.boxes, box];
      const prefix = prefixOf(box);
      write(withSequence({ ...data, boxes }, prefix, Math.max(lastOf(data, prefix), box.sequence)));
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
    transport: box.transport ?? (prefixOf(box) === 'CR' ? 'car' : 'truck'),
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
    setLabel: ({ code }, labeledAt) =>
      run(() => {
        const data = read();
        const updatedAt = labeledAt ?? now();
        write({
          ...data,
          boxes: data.boxes.map((box) =>
            box.code === code ? { ...box, labeledAt: labeledAt ?? undefined, updatedAt } : box,
          ),
        });
      }),
    layoutHomeBoxes: (changes) =>
      run(() => {
        const data = read();
        const placements = changes(data.boxes.filter(goesInTruck).map(upgrade));
        const boxes = data.boxes.map((box) => {
          const placement = placements.get(box.code);
          if (placement === undefined) return box;
          const { placement: _old, ...fields } = box;
          return { ...fields, ...(placement ? { placement } : {}), updatedAt: now() };
        });
        if (placements.size) write({ ...data, boxes });
        return boxes.filter(goesInTruck).map(upgrade);
      }),
    setDestination: (code, roomId) =>
      run(() => {
        const data = read();
        const box = data.boxes.find((candidate) => candidate.code === code);
        if (!box || !goesInTruck(box)) throw new Error('Box not available for unloading');
        const { placement: _old, destinationRoomId: _room, ...fields } = box;
        const next = {
          ...fields,
          ...boxDestinationFields({ ...box, ...boxDestinationPatch(box, roomId) }),
          updatedAt: now(),
        };
        write({
          ...data,
          boxes: data.boxes.map((candidate) => (candidate === box ? next : candidate)),
        });
      }),
    get: (code) =>
      run(() => {
        const data = read();
        let current = code;
        for (let hops = 0; hops < 5 && data.renamed?.[current]; hops += 1)
          current = data.renamed[current] ?? current;
        const box = data.boxes.find((candidate) => candidate.code === current);
        return box ? upgrade(box) : null;
      }),
    create: (dimensions = null, prefix = 'CX') =>
      run(() => {
        const data = read();
        const sequence = nextSequence(data, prefix);
        const box = createBox(sequence, now(), dimensions, prefix);
        write(withSequence({ ...data, boxes: [...data.boxes, box] }, prefix, sequence));
        return box;
      }),
    previewCode: (prefix) => run(() => formatBoxCode(nextSequence(read(), prefix), prefix)),
    changeCode: (box, prefix) =>
      run(() => {
        const data = read();
        const sequence = nextSequence(data, prefix);
        const code = formatBoxCode(sequence, prefix);
        const transport = prefix === 'CI' ? box.transport : prefix === 'CR' ? 'car' : 'truck';
        const renamed: Box = { ...box, code, sequence, transport, updatedAt: now() };
        const boxes = data.boxes.map((candidate) =>
          candidate.code === box.code
            ? renamed
            : candidate.parentBoxCode === box.code
              ? { ...candidate, parentBoxCode: code }
              : candidate,
        );
        const next = withSequence({ ...data, boxes }, prefix, sequence);
        write({ ...next, renamed: { ...data.renamed, [box.code]: code } });
        return renamed;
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
