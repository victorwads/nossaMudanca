import { watchLocalCollection, syncStamp } from '@/shared/config/firestoreLocalFirst';
import { collection, setDoc, doc, writeBatch, type Firestore } from 'firebase/firestore';
import type { EmbeddingEntity, EmbeddingEntry } from '../models/embeddingIndex';

/** Documento moves/{moveId}/embeddings/{entity}__{id}__{chunk} (docs/data-model.md). */
interface EmbeddingDocument {
  entity: EmbeddingEntity;
  path: string;
  boxCode: string;
  itemId?: string;
  chunk: number;
  textHash: string;
  text: string;
  model: string;
  dims: number;
  vector: number[];
  updatedAt: string;
  deleted?: boolean;
}

const ENTITIES: readonly EmbeddingEntity[] = ['box', 'item', 'photo', 'audio', 'furniture'];

function toEntry(key: string, data: EmbeddingDocument): EmbeddingEntry | null {
  const parts = key.split('__');
  if (
    data.deleted ||
    parts.length < 3 ||
    !ENTITIES.includes(data.entity) ||
    !Array.isArray(data.vector)
  )
    return null;
  const keyId = parts.slice(1, -1).join('__');
  let id = keyId;
  if (data.entity === 'furniture') {
    try {
      id = decodeURIComponent(keyId);
    } catch {
      return null;
    }
  }
  return {
    key,
    entity: data.entity,
    id,
    path: data.path,
    boxCode: data.boxCode,
    itemId: data.itemId ?? null,
    chunk: data.chunk,
    text: data.text,
    textHash: data.textHash,
    model: data.model,
    dims: data.dims,
    vector: data.vector,
    updatedAt: data.updatedAt,
  };
}

const toDocument = (entry: EmbeddingEntry): EmbeddingDocument => ({
  entity: entry.entity,
  path: entry.path,
  boxCode: entry.boxCode,
  ...(entry.itemId ? { itemId: entry.itemId } : {}),
  chunk: entry.chunk,
  textHash: entry.textHash,
  text: entry.text,
  model: entry.model,
  dims: entry.dims,
  vector: entry.vector,
  updatedAt: entry.updatedAt,
});

/** Falha de escrita (ex.: sem permissão): o trecho volta a ficar pendente na próxima passada. */
const ignore = () => undefined;

/** Lote pequeno: cada vetor tem ~5 KB e o batch do Firestore tem limite de tamanho. */
const WRITE_BATCH = 50;

/** Índice vetorial da mudança: compartilhado entre aparelhos (qualquer um grava, todos leem). */
export function createFirestoreEmbeddingIndex(db: Firestore, moveId: string) {
  const embeddings = collection(db, 'moves', moveId, 'embeddings');
  return {
    /** Escuta o índice (cache offline + mudanças de outros aparelhos). */
    subscribe: (
      onChange: (entries: ReadonlyMap<string, EmbeddingEntry>) => void,
      onError: () => void,
    ): (() => void) =>
      watchLocalCollection(
        embeddings,
        embeddings.path,
        (snapshot) => {
          const entries = new Map<string, EmbeddingEntry>();
          for (const item of snapshot.docs) {
            const entry = toEntry(item.id, item.data() as EmbeddingDocument);
            if (entry) entries.set(entry.key, entry);
          }
          onChange(entries);
        },
        onError,
      ),
    /**
     * Grava sem esperar o servidor: com o cache persistente a escrita vale na hora (o snapshot
     * local já a mostra) e sincroniza quando houver rede, então a fila anda mesmo offline.
     */
    save: (entries: readonly EmbeddingEntry[]): Promise<void> => {
      for (let start = 0; start < entries.length; start += WRITE_BATCH) {
        const batch = writeBatch(db);
        for (const entry of entries.slice(start, start + WRITE_BATCH))
          batch.set(doc(embeddings, entry.key), { ...toDocument(entry), ...syncStamp() });
        batch.commit().catch(ignore);
      }
      return Promise.resolve();
    },
    remove: (keys: readonly string[]): Promise<void> => {
      const updatedAt = new Date().toISOString();
      for (const key of keys)
        setDoc(doc(embeddings, key), { deleted: true, updatedAt, ...syncStamp() }).catch(ignore);
      return Promise.resolve();
    },
  };
}

export type FirestoreEmbeddingIndex = ReturnType<typeof createFirestoreEmbeddingIndex>;
