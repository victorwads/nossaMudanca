import { apartmentPlanView, furnitureSearchText, type DocData } from '@nossa-mudanca/app-tools';
import {
  collection,
  doc,
  getDocFromCache,
  getDocFromServer,
  getDocsFromCache,
  getDocsFromServer,
  type CollectionReference,
  type Firestore,
  type QuerySnapshot,
} from 'firebase/firestore';
import {
  audioText,
  boxText,
  itemText,
  photoText,
  type EmbeddingSource,
} from '../models/embeddingIndex';

/** Campos lidos para indexar (projeção privada; contrato em docs/data-model.md). */
interface BoxFields {
  code?: string;
  name?: string;
  category?: string;
  fragileNote?: string | null;
  itemCount?: number;
  photoCount?: number;
  audioCount?: number;
  deletedAt?: string;
}
interface ItemFields {
  name?: string;
  quantity?: number;
  description?: string;
  photoCount?: number;
  deletedAt?: string;
}
interface PhotoFields {
  description?: string | null;
  extractedText?: string | null;
  deletedAt?: string;
}
interface AudioFields {
  transcript?: string | null;
  deletedAt?: string;
}

export function furnitureSources(path: string, data: DocData | undefined): EmbeddingSource[] {
  return apartmentPlanView(data !== undefined, data)
    .furniture.filter(({ id }) => typeof id === 'string' && id.length > 0)
    .map((item) => ({
      entity: 'furniture',
      id: item.id,
      path,
      boxCode: '',
      itemId: null,
      text: furnitureSearchText(item),
    }));
}

export interface SourceRead {
  sources: EmbeddingSource[];
  /** Tudo veio do servidor: pode apagar vetores órfãos com segurança. */
  complete: boolean;
}

/** Contador conhecido igual a zero: a subcoleção nem é lida (economiza leituras). */
const empty = (count: number | undefined) => count === 0;

/**
 * Lê móveis do plano e entidades vivas das caixas (itens, fotos, áudios), ignorando
 * o que tem deletedAt e o que está dentro de algo removido. `fresh` lê do servidor (e atualiza o
 * cache); senão só do cache local do Firestore (sem custo, funciona offline).
 */
export async function readEmbeddingSources(
  db: Firestore,
  moveId: string,
  fresh: boolean,
): Promise<SourceRead> {
  let complete = fresh;
  async function read(ref: CollectionReference): Promise<QuerySnapshot> {
    if (fresh) {
      try {
        return await getDocsFromServer(ref);
      } catch {
        complete = false;
      }
    }
    return getDocsFromCache(ref);
  }

  const sources: EmbeddingSource[] = [];
  async function readFurniture() {
    const ref = doc(db, 'moves', moveId, 'plans', 'apartment');
    if (fresh) {
      try {
        return furnitureSources(ref.path, (await getDocFromServer(ref)).data());
      } catch {
        complete = false;
      }
    }
    try {
      return furnitureSources(ref.path, (await getDocFromCache(ref)).data());
    } catch {
      return [];
    } // Sem documento em cache, ou sem leitura; não remove órfãos.
  }
  const [boxes, furniture] = await Promise.all([
    read(collection(db, 'moves', moveId, 'boxes')),
    readFurniture(),
  ]);
  sources.push(...furniture);
  await Promise.all(
    boxes.docs.map(async (boxDoc) => {
      const box = boxDoc.data() as BoxFields;
      if (box.deletedAt) return;
      const boxCode = box.code ?? boxDoc.id;
      const boxPath = boxDoc.ref.path;
      sources.push({
        entity: 'box',
        id: boxCode,
        path: boxPath,
        boxCode,
        itemId: null,
        text: boxText({ ...box, code: boxCode }),
      });
      const [items, photos, audios] = await Promise.all([
        empty(box.itemCount) ? null : read(collection(boxDoc.ref, 'items')),
        empty(box.photoCount) ? null : read(collection(boxDoc.ref, 'photos')),
        empty(box.audioCount) ? null : read(collection(boxDoc.ref, 'audios')),
      ]);
      const pushPhotos = (snapshot: QuerySnapshot | null, itemId: string | null) => {
        for (const photoDoc of snapshot?.docs ?? []) {
          const photo = photoDoc.data() as PhotoFields;
          if (photo.deletedAt) continue;
          sources.push({
            entity: 'photo',
            id: photoDoc.id,
            path: photoDoc.ref.path,
            boxCode,
            itemId,
            text: photoText(photo),
          });
        }
      };
      pushPhotos(photos, null);
      for (const audioDoc of audios?.docs ?? []) {
        const audio = audioDoc.data() as AudioFields;
        if (audio.deletedAt) continue;
        sources.push({
          entity: 'audio',
          id: audioDoc.id,
          path: audioDoc.ref.path,
          boxCode,
          itemId: null,
          text: audioText(audio),
        });
      }
      await Promise.all(
        (items?.docs ?? []).map(async (itemDoc) => {
          const item = itemDoc.data() as ItemFields;
          if (item.deletedAt) return;
          sources.push({
            entity: 'item',
            id: itemDoc.id,
            path: itemDoc.ref.path,
            boxCode,
            itemId: itemDoc.id,
            text: itemText({ ...item, name: item.name ?? '' }),
          });
          if (!empty(item.photoCount))
            pushPhotos(await read(collection(itemDoc.ref, 'photos')), itemDoc.id);
        }),
      );
    }),
  );
  // Ordem estável (caixa, depois caminho) para a fila andar caixa por caixa.
  sources.sort((a, b) => a.path.localeCompare(b.path));
  return { sources, complete };
}
