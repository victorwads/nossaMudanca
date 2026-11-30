import {
  collection,
  deleteField,
  doc,
  getDoc,
  getDocs,
  runTransaction,
  Timestamp,
  writeBatch,
  type DocumentReference,
  type Firestore,
} from 'firebase/firestore';
import { deleteObject, ref as storageRef, type FirebaseStorage } from 'firebase/storage';
import {
  boxDestinationFields,
  boxDestinationPatch,
  goesInTruck,
  toBox,
  validateBoxDestination,
  boxSequencePatch,
  boxSequencesOf,
  changeBoxCode,
  contributorsOf,
  transportOf,
} from '@nossa-mudanca/app-tools';
import { createWebBoxCodeStore } from '@/shared/config/webBoxCodeStore';
import {
  createBox,
  formatBoxCode,
  type Box,
  type BoxDimensions,
  type BoxItem,
  type BoxTransport,
} from '../models/box';
import { aiReviewPendingFields } from './aiReviewFields';
import { contributionFields } from './contributionFields';
import { sortBoxes, type BoxRepository } from './boxRepository';

/** Documento `moves/{moveId}/boxes/{code}` (privado a este serviço; ver docs/data-model.md). */
interface BoxDocument {
  code: string;
  sequence: number;
  name?: string;
  category?: string;
  dimensions?: BoxDimensions | null;
  /** Caixa mãe (docs/data-model.md, "Caixa dentro de caixa"). */
  parentBoxCode?: string | null;
  itemCount?: number;
  photoCount?: number;
  audioCount?: number;
  /** Revisão dos itens pela IA (docs/data-model.md, "Revisão de itens pela IA"). */
  aiReview?: { status?: 'pending' | 'validated'; contentChangedAt?: unknown };
  /** Caixa fechada manualmente; ausente = aberta. */
  closed?: { at?: unknown; by?: string } | null;
  /** uids de quem escreveu na caixa (arrayUnion); caixas antigas derivam de createdBy/updatedBy. */
  contributors?: string[];
  /** Caixa frágil (docs/data-model.md, "Caixa frágil"); ausente = não frágil. */
  fragile?: boolean;
  fragileNote?: string | null;
  /** Caminhão ou carro; ausente = derivado do prefixo (CR = carro). */
  transport?: BoxTransport;
  /** Lápide de troca de código: o código novo desta caixa. */
  renamedTo?: string;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
  updatedBy?: string;
  /** Remoção lógica (ex.: pelo MCP): a caixa some das listas. */
  deletedAt?: string;
  deletedBy?: string;
  /** Formato antigo: itens em array no documento da caixa (migrado ao ler). */
  items?: LegacyItem[];
}

interface LegacyItem {
  id: string;
  name: string;
  quantity: number;
}

/** Documento `.../boxes/{code}/items/{itemId}`. */
interface ItemDocument {
  name: string;
  quantity: number;
  description?: string;
  photoCount?: number;
  createdAt?: string;
  updatedAt?: string;
  updatedBy?: string;
  deletedAt?: string;
  deletedBy?: string;
}

const toItem = (id: string, data: ItemDocument, fallbackDate: string): BoxItem => ({
  id,
  name: data.name,
  quantity: data.quantity,
  description: data.description ?? '',
  photoCount: data.photoCount ?? 0,
  createdAt: data.createdAt ?? fallbackDate,
});

/** `closed.at` pode vir como ISO (app) ou Timestamp (MCP). */
const toIsoOrNull = (value: unknown): string | null => {
  if (typeof value === 'string') return value;
  if (value instanceof Timestamp) return value.toDate().toISOString();
  // Timestamp de outra instância do SDK (ex.: cache do bundler): usa toDate se existir.
  const toDate = (value as { toDate?: () => Date } | null)?.toDate;
  return typeof toDate === 'function' ? toDate.call(value).toISOString() : null;
};
const toIso = (value: unknown, fallback: string): string => toIsoOrNull(value) ?? fallback;

/**
 * Caixas em `moves/{moveId}/boxes/{code}` e itens em `.../items/{itemId}`. O código
 * sequencial por prefixo (CX-001, CR-001, CI-001) vem de `boxSequences` da mudança (legado:
 * `lastBoxSequence` = CX), em transação, pulando códigos já usados.
 */
export function createFirestoreBoxRepository(
  db: Firestore,
  storage: FirebaseStorage,
  moveId: string,
  userId: string,
  now: () => string = () => new Date().toISOString(),
): BoxRepository {
  const move = doc(db, 'moves', moveId);
  const boxes = collection(move, 'boxes');
  const boxRef = (code: string) => doc(boxes, code);
  const itemsOf = (code: string) => collection(boxRef(code), 'items');

  /** Move itens do array antigo para a subcoleção (uma única vez). */
  async function migrateLegacyItems(ref: DocumentReference, data: BoxDocument): Promise<void> {
    if (!data.items) return;
    const batch = writeBatch(db);
    for (const item of data.items) {
      batch.set(doc(ref, 'items', item.id), {
        name: item.name,
        quantity: item.quantity,
        photoCount: 0,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        updatedBy: userId,
      } satisfies ItemDocument);
    }
    batch.update(ref, { items: deleteField(), itemCount: data.items.length });
    await batch.commit();
  }

  async function load(ref: DocumentReference, data: BoxDocument): Promise<Box> {
    await migrateLegacyItems(ref, data);
    const snapshot = await getDocs(collection(ref, 'items'));
    const items = snapshot.docs
      .map((item) => ({ id: item.id, data: item.data() as ItemDocument }))
      .filter((item) => !item.data.deletedAt)
      .map((item) => toItem(item.id, item.data, data.createdAt))
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    return {
      code: data.code,
      sequence: data.sequence,
      name: data.name ?? '',
      category: data.category ?? '',
      dimensions: data.dimensions ?? null,
      ...boxDestinationFields({ ...data }),
      parentBoxCode: data.parentBoxCode ?? null,
      items,
      photoCount: data.photoCount ?? 0,
      audioCount: data.audioCount ?? 0,
      aiReviewStatus: data.aiReview?.status ?? null,
      aiReviewChangedAt: data.aiReview?.contentChangedAt
        ? toIsoOrNull(data.aiReview.contentChangedAt)
        : null,
      closed: data.closed
        ? { at: toIso(data.closed.at, data.updatedAt), by: data.closed.by ?? null }
        : null,
      contributors: contributorsOf({ ...data }),
      fragile: data.fragile === true,
      fragileNote: typeof data.fragileNote === 'string' ? data.fragileNote : '',
      transport: transportOf({ ...data }),
      createdAt: data.createdAt,
      updatedAt: data.updatedAt,
    };
  }

  const boxFields = (box: Box) => ({
    name: box.name,
    category: box.category,
    dimensions: box.dimensions,
    parentBoxCode: box.parentBoxCode,
    transport: box.transport,
    itemCount: box.items.length,
    // box.contributors já inclui os derivados de caixas antigas: gravá-los juntos os preserva.
    ...contributionFields(userId, box.updatedAt, box.contributors),
  });

  /** Apaga os arquivos das fotos e áudios (falhas não impedem apagar os documentos). */
  async function deleteFiles(photos: { data: () => unknown }[]): Promise<void> {
    await Promise.all(
      photos.map((photo) => {
        const path = (photo.data() as { storagePath?: string }).storagePath;
        return path
          ? deleteObject(storageRef(storage, path)).catch(() => undefined)
          : Promise.resolve();
      }),
    );
  }

  return {
    list: async () => {
      const snapshot = await getDocs(boxes);
      const loaded = await Promise.all(
        snapshot.docs
          .map((item) => ({ ref: item.ref, data: item.data() as BoxDocument }))
          .filter((item) => !item.data.deletedAt)
          .map((item) => load(item.ref, item.data)),
      );
      return sortBoxes(loaded);
    },
    layoutHomeBoxes: async (changes) => {
      // O Web SDK não lê consultas em transações: resolve as referências primeiro.
      const snapshot = await getDocs(boxes);
      if (snapshot.empty) return [];
      const time = now();
      return runTransaction(db, async (transaction) => {
        const docs = await Promise.all(snapshot.docs.map(({ ref }) => transaction.get(ref)));
        const live = docs.flatMap((entry) => {
          const data = entry.data();
          return data && goesInTruck({ ...data, code: entry.id })
            ? [{ ref: entry.ref, data, box: toBox({ ...data, code: entry.id }) }]
            : [];
        });
        const placements = changes(live.map(({ box }) => box));
        return live.map(({ ref, data, box }) => {
          const placement = placements.get(box.code);
          if (placement === undefined) return box;
          transaction.update(ref, {
            placement,
            ...contributionFields(userId, time, box.contributors),
          });
          return toBox({ ...data, code: box.code, placement });
        });
      });
    },
    setDestination: (code, roomId) =>
      runTransaction(db, async (transaction) => {
        const ref = boxRef(code);
        const data = (await transaction.get(ref)).data();
        if (!data || !goesInTruck({ ...data, code }))
          throw new Error('Box not available for unloading');
        if (roomId)
          validateBoxDestination(
            (await transaction.get(doc(move, 'plans', 'apartment'))).data(),
            roomId,
          );
        transaction.update(ref, {
          ...boxDestinationPatch(data, roomId),
          ...contributionFields(userId, now(), contributorsOf(data)),
        });
      }),
    get: async (code) => {
      // Código trocado: segue renamedTo (links antigos /boxes/CX-012 abrem a caixa nova).
      let current = code;
      for (let hops = 0; hops < 5; hops += 1) {
        const snapshot = await getDoc(boxRef(current));
        if (!snapshot.exists()) return null;
        const data = snapshot.data() as BoxDocument;
        if (!data.deletedAt) return load(snapshot.ref, data);
        if (!data.renamedTo) return null;
        current = data.renamedTo;
      }
      return null;
    },
    create: (dimensions = null, prefix = 'CX') =>
      runTransaction(db, async (transaction) => {
        const current = await transaction.get(move);
        let sequence = boxSequencesOf(current.data())[prefix] + 1;
        // Contador defasado, caixas removidas ou lápides de troca de código: pula códigos usados.
        while ((await transaction.get(boxRef(formatBoxCode(sequence, prefix)))).exists())
          sequence += 1;
        const box = {
          ...createBox(sequence, now(), dimensions, prefix),
          contributors: [userId],
        };
        transaction.update(move, boxSequencePatch(prefix, sequence));
        transaction.set(boxRef(box.code), {
          code: box.code,
          sequence: box.sequence,
          ...boxFields(box),
          contributors: [userId],
          createdBy: userId,
          photoCount: 0,
          audioCount: 0,
          createdAt: box.createdAt,
        } satisfies BoxDocument);
        return box;
      }),
    previewCode: async (prefix) => {
      let sequence = boxSequencesOf((await getDoc(move)).data())[prefix] + 1;
      while ((await getDoc(boxRef(formatBoxCode(sequence, prefix)))).exists()) sequence += 1;
      return formatBoxCode(sequence, prefix);
    },
    changeCode: async (box, prefix) => {
      const changed = await changeBoxCode(createWebBoxCodeStore(db), {
        moveId,
        boxCode: box.code,
        prefix,
        uid: userId,
        now,
      });
      const snapshot = await getDoc(boxRef(changed.code));
      return load(snapshot.ref, snapshot.data() as BoxDocument);
    },
    saveBox: async (box) => {
      const batch = writeBatch(db);
      batch.update(boxRef(box.code), {
        ...boxFields(box),
        closed: box.closed ? { at: box.closed.at, by: box.closed.by ?? userId } : deleteField(),
        fragile: box.fragile ? true : deleteField(),
        fragileNote: box.fragileNote ? box.fragileNote : deleteField(),
      });
      await batch.commit();
    },
    saveItem: async (box, item) => {
      const batch = writeBatch(db);
      // photoCount não é sobrescrito aqui: é mantido por incremento ao subir/remover fotos.
      batch.set(
        doc(itemsOf(box.code), item.id),
        {
          name: item.name,
          quantity: item.quantity,
          description: item.description,
          createdAt: item.createdAt,
          updatedAt: box.updatedAt,
          updatedBy: userId,
        } satisfies ItemDocument,
        { merge: true },
      );
      batch.update(boxRef(box.code), boxFields(box));
      await batch.commit();
    },
    removeItem: async (box, itemId) => {
      const item = doc(itemsOf(box.code), itemId);
      const photos = await getDocs(collection(item, 'photos'));
      await deleteFiles(photos.docs);
      const batch = writeBatch(db);
      photos.docs.forEach((photo) => {
        batch.delete(photo.ref);
      });
      batch.delete(item);
      // Remover as fotos do item também muda o conteúdo que a IA revisou.
      batch.update(boxRef(box.code), {
        ...boxFields(box),
        ...(photos.empty ? {} : aiReviewPendingFields()),
      });
      await batch.commit();
    },
    remove: async (code) => {
      const ref = boxRef(code);
      const [items, photos, audios] = await Promise.all([
        getDocs(itemsOf(code)),
        getDocs(collection(ref, 'photos')),
        getDocs(collection(ref, 'audios')),
      ]);
      const itemPhotos = await Promise.all(
        items.docs.map((item) => getDocs(collection(item.ref, 'photos'))),
      );
      const files = [
        ...itemPhotos.flatMap((snapshot) => snapshot.docs),
        ...photos.docs,
        ...audios.docs,
      ];
      await deleteFiles(files);
      const batch = writeBatch(db);
      [...files, ...items.docs].forEach((entry) => {
        batch.delete(entry.ref);
      });
      batch.delete(ref);
      await batch.commit();
    },
  };
}
