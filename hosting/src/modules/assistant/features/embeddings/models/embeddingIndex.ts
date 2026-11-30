import { chunkText } from './chunking';
import { documentInput } from './embeddingModel';
import { textHash } from './textHash';

/** O que é indexado (docs/data-model.md, "Embeddings no aparelho"). */
export type EmbeddingEntity = 'box' | 'item' | 'photo' | 'audio' | 'furniture';

/** Entidade viva da mudança com o texto a embedar (antes de dividir em trechos). */
export interface EmbeddingSource {
  entity: EmbeddingEntity;
  /** Código da caixa, ID do documento ou ID do móvel no plano. */
  id: string;
  /** Caminho do documento de origem no Firestore. */
  path: string;
  boxCode: string;
  itemId: string | null;
  text: string;
}

/** Um trecho do texto de uma entidade, pronto para embedar e gravar. */
export interface EmbeddingChunk extends Omit<EmbeddingSource, 'text'> {
  /** ID do documento em moves/{moveId}/embeddings: {entity}__{id}__{chunk}. */
  key: string;
  chunk: number;
  text: string;
  /** Hash do texto enviado ao modelo + modelo + dimensão. */
  textHash: string;
}

/** Vetor gravado no índice. */
export interface EmbeddingEntry extends EmbeddingChunk {
  model: string;
  dims: number;
  vector: number[];
  updatedAt: string;
}

export interface EmbeddingModelRef {
  id: string;
  dims: number;
}

export const embeddingKey = (entity: EmbeddingEntity, id: string, chunk: number): string =>
  `${entity}__${entity === 'furniture' ? encodeURIComponent(id) : id}__${chunk}`;

const join = (parts: readonly (string | null | undefined)[], separator: string): string =>
  parts
    .map((part) => (part ?? '').trim())
    .filter(Boolean)
    .join(separator);

/** Caixa: código + nome + categoria + nota de frágil. */
export function boxText(box: {
  code: string;
  name?: string | null;
  category?: string | null;
  fragileNote?: string | null;
}): string {
  return join([box.code, box.name, box.category, box.fragileNote], ' · ');
}

/** Item: quantidade + nome + descrição. */
export function itemText(item: {
  name: string;
  quantity?: number | null;
  description?: string | null;
}): string {
  const name = item.name.trim();
  if (!name) return join([item.description], '');
  const quantity = item.quantity && item.quantity > 1 ? `${item.quantity} × ${name}` : name;
  return join([quantity, item.description], '. ');
}

/** Foto: descrição + texto lido na imagem. */
export function photoText(photo: {
  description?: string | null;
  extractedText?: string | null;
}): string {
  return join([photo.description, photo.extractedText], '\n');
}

/** Áudio: transcrição. */
export function audioText(audio: { transcript?: string | null }): string {
  return join([audio.transcript], '');
}

/** Divide as entidades em trechos com hash; entidades sem texto não geram trechos. */
export function toChunks(
  sources: readonly EmbeddingSource[],
  model: EmbeddingModelRef,
): EmbeddingChunk[] {
  const chunks: EmbeddingChunk[] = [];
  const seen = new Set<string>();
  for (const source of sources) {
    chunkText(source.text).forEach((text, chunk) => {
      const key = embeddingKey(source.entity, source.id, chunk);
      if (seen.has(key)) return;
      seen.add(key);
      chunks.push({
        key,
        entity: source.entity,
        id: source.id,
        path: source.path,
        boxCode: source.boxCode,
        itemId: source.itemId,
        chunk,
        text,
        textHash: textHash(`${model.id}|${model.dims}|${documentInput(text)}`),
      });
    });
  }
  return chunks;
}

export interface IndexPlan {
  /** Trechos sem vetor ou com texto/modelo diferente: precisam do modelo. */
  pending: EmbeddingChunk[];
  /** Mesmo texto, mas a entidade mudou de caminho (ex.: troca de código da caixa): só regrava. */
  relocate: { chunk: EmbeddingChunk; vector: number[] }[];
  /** Vetores cuja entidade não existe mais (removida, soft-deleted ou trecho a menos). */
  orphans: string[];
  total: number;
  indexed: number;
}

export interface PlanOptions {
  /** Reindexar: estes trechos são embedados de novo mesmo com o hash igual. */
  force?: ReadonlySet<string>;
  /** Só remove órfãos quando a leitura das entidades foi completa (servidor). */
  removeOrphans: boolean;
}

/** Compara os trechos atuais com o índice e decide o que falta, o que mudou e o que sobrou. */
export function planIndex(
  chunks: readonly EmbeddingChunk[],
  index: ReadonlyMap<string, EmbeddingEntry>,
  options: PlanOptions,
): IndexPlan {
  const pending: EmbeddingChunk[] = [];
  const relocate: IndexPlan['relocate'] = [];
  const live = new Set<string>();
  for (const chunk of chunks) {
    live.add(chunk.key);
    const entry = index.get(chunk.key);
    const stale = entry?.textHash !== chunk.textHash || options.force?.has(chunk.key) === true;
    if (!entry || stale) {
      pending.push(chunk);
    } else if (
      entry.path !== chunk.path ||
      entry.boxCode !== chunk.boxCode ||
      entry.itemId !== chunk.itemId
    ) {
      relocate.push({ chunk, vector: entry.vector });
    }
  }
  const orphans = options.removeOrphans ? [...index.keys()].filter((key) => !live.has(key)) : [];
  return {
    pending,
    relocate,
    orphans,
    total: chunks.length,
    indexed: chunks.length - pending.length,
  };
}
