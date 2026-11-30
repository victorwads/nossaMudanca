import type { DocData, ScannedBox } from './documents.js';
import { chunkWords } from './embeddingChunks.js';
import { cosineSimilarity } from './embeddingMath.js';
import { EMBEDDING_MODEL } from './embeddingModel.js';
import { audioText, boxText, itemText, photoText } from './embeddingText.js';

export const BOX_SEARCH_DEFAULT_LIMIT = 8;
export const BOX_SEARCH_MAX_LIMIT = 20;
type Source = 'box' | 'item' | 'photo_description' | 'photo_text' | 'audio_transcript';
type Fallback = 'no_index' | 'index_unavailable' | 'embedding_unavailable' | 'embedding_error';
export type QueryEmbedder = (query: string) => Promise<readonly number[] | null>;

interface Location {
  boxCode: string;
  boxName: string;
  path: string;
  itemId?: string;
  itemName?: string;
}
interface Field { source: Source; text: string }
interface DocumentSource extends Location {
  entity: 'box' | 'item' | 'photo' | 'audio';
  text: string;
  fields: Field[];
}
export interface BoxSearchHit extends Location {
  source: Source;
  snippet: string;
  score: number;
}
export type BoxSearchResult =
  | { mode: 'vector'; hits: BoxSearchHit[] }
  | { mode: 'text'; fallbackReason: Fallback; hits: BoxSearchHit[] };

function sources(moveId: string, scan: readonly ScannedBox[]): DocumentSource[] {
  const result: DocumentSource[] = [];
  for (const { box, items, photos, audios } of scan) {
    const path = `moves/${moveId}/boxes/${box.code}`;
    const location = { boxCode: box.code, boxName: box.name };
    const boxLabel = boxText(box);
    result.push({ ...location, path, entity: 'box', text: boxLabel, fields: [{ source: 'box', text: boxLabel }] });
    const addPhoto = (photo: (typeof photos)[number], owner: Location) => {
      const fields: Field[] = [
        { source: 'photo_description', text: photo.description?.trim() ?? '' },
        { source: 'photo_text', text: photo.extractedText?.trim() ?? '' },
      ];
      result.push({ ...owner, path: photo.path, entity: 'photo', text: photoText(photo), fields: fields.filter(({ text }) => text) });
    };
    for (const photo of photos) addPhoto(photo, { ...location, path });
    for (const { item, photos: itemPhotos } of items) {
      const owner = { ...location, path: `${path}/items/${item.id}`, itemId: item.id, itemName: item.name };
      const text = itemText(item);
      result.push({ ...owner, entity: 'item', text, fields: [{ source: 'item', text }] });
      for (const photo of itemPhotos) addPhoto(photo, owner);
    }
    for (const audio of audios) {
      const text = audioText(audio);
      result.push({ ...location, path: audio.path, entity: 'audio', text, fields: [{ source: 'audio_transcript', text }] });
    }
  }
  return result;
}

const normalize = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const tokens = (text: string): string[] => normalize(text).match(/[\p{L}\p{N}]+/gu) ?? [];
const stopWords = new Set('a as o os de da das do dos em no na nos nas onde esta estao qual quais que tem com um uma the a an of is are where which in on with find me'.split(' '));
const termsOf = (query: string) => [...new Set(tokens(query).filter((term) => !stopWords.has(term)))];
const scoreText = (text: string, terms: readonly string[]) => {
  const words = new Set(tokens(text));
  const count = terms.filter((term) => words.has(term)).length;
  return count ? count / terms.length : 0;
};

function hit(doc: DocumentSource, field: Field, score: number, terms: readonly string[]): BoxSearchHit {
  const { boxCode, boxName, path, itemId, itemName } = doc;
  // Center long snippets near a literal match, when available; keep the original accents.
  const words = field.text.split(/\s+/).filter(Boolean);
  const position = words.findIndex((word) => tokens(word).some((wordToken) => terms.includes(wordToken)));
  const start = Math.max(0, position - 8);
  const excerpt = words.slice(start, start + 40).join(' ');
  const snippet = (start ? '…' : '') + excerpt.slice(0, 260) +
    (start + 40 < words.length || excerpt.length > 260 ? '…' : '');
  return {
    boxCode, boxName, path, ...(itemId !== undefined ? { itemId } : {}),
    ...(itemName !== undefined ? { itemName } : {}), source: field.source, snippet,
    score: Math.round(Math.min(1, score) * 10000) / 10000,
  };
}

function isVector(vector: unknown): vector is readonly number[] {
  return Array.isArray(vector) && vector.length === EMBEDDING_MODEL.dims &&
    vector.every((value: unknown) => typeof value === 'number' && Number.isFinite(value)) &&
    vector.some((value: number) => value !== 0);
}

/** Resolve photo provenance by intersecting the winning chunk with the original fields. */
function chunkField(doc: DocumentSource, start: number, end: number, terms: readonly string[]): Field | undefined {
  let offset = 0;
  const choices = doc.fields.flatMap(({ source, text }) => {
    const words = text.split(/\s+/).filter(Boolean);
    const contribution = words.slice(Math.max(0, start - offset), Math.max(0, end - offset)).join(' ');
    offset += words.length;
    return contribution ? [{ source, text: contribution }] : [];
  });
  // Legacy photo vectors can contain both fields: prefer literal evidence if present,
  // otherwise choose the field contributing most of the matching chunk.
  return choices.sort((a, b) => scoreText(b.text, terms) - scoreText(a.text, terms) || b.text.length - a.text.length)[0];
}

/** Shared ranking over current documents. Never trust the index for paths, names or snippets. */
export async function searchBoxes(
  input: { moveId: string; query: string; limit?: number | undefined },
  scan: readonly ScannedBox[],
  readIndex: () => Promise<readonly DocData[]>,
  embed: QueryEmbedder,
): Promise<BoxSearchResult> {
  const { moveId, query, limit = BOX_SEARCH_DEFAULT_LIMIT } = input;
  const docs = sources(moveId, scan);
  const terms = termsOf(query);
  const rank = (hits: BoxSearchHit[]) => hits.sort((a, b) => b.score - a.score || a.path.localeCompare(b.path)).slice(0, limit);
  const fallback = (fallbackReason: Fallback): BoxSearchResult => ({
    mode: 'text', fallbackReason, hits: rank(docs.flatMap((doc) => {
      const best = doc.fields.map((field) => ({ field, score: scoreText(field.text, terms) }))
        .sort((a, b) => b.score - a.score)[0];
      return best && best.score > 0 ? [hit(doc, best.field, best.score, terms)] : [];
    })),
  });

  let entries: readonly DocData[];
  try { entries = await readIndex(); }
  catch { return fallback('index_unavailable'); }
  const current = new Map(docs.map((doc) => [doc.path, doc]));
  const chunks = new Map<string, ReturnType<typeof chunkWords>>();
  const candidates = entries.flatMap((entry) => {
    if (entry.model !== EMBEDDING_MODEL.id || entry.dims !== EMBEDDING_MODEL.dims || !isVector(entry.vector)) return [];
    const doc = typeof entry.path === 'string' ? current.get(entry.path) : undefined;
    if (!doc || doc.entity !== entry.entity || typeof entry.chunk !== 'number' || !Number.isInteger(entry.chunk)) return [];
    let parts = chunks.get(doc.path);
    if (!parts) {
      parts = chunkWords(doc.text);
      chunks.set(doc.path, parts);
    }
    const chunk = parts[entry.chunk];
    // Indexing is asynchronous. Ignore old text and vectors left by a rename or soft-delete.
    return chunk && chunk.text === entry.text ? [{ doc, chunk, vector: entry.vector }] : [];
  });
  if (!candidates.length) return fallback('no_index');

  let vector: readonly number[] | null;
  try { vector = await embed(query); }
  catch { return fallback('embedding_error'); }
  if (vector === null) return fallback('embedding_unavailable');
  if (!isVector(vector)) return fallback('embedding_error');
  const best = new Map<string, { field: Field; doc: DocumentSource; score: number }>();
  for (const candidate of candidates) {
    const { doc, chunk } = candidate;
    const score = cosineSimilarity(vector, candidate.vector);
    if (!Number.isFinite(score) || score < 0.3 || (best.get(doc.path)?.score ?? 0) >= score) continue;
    const field = chunkField(doc, chunk.start, chunk.end, terms);
    if (field) best.set(doc.path, { field, doc, score });
  }
  return { mode: 'vector', hits: rank([...best.values()].map(({ doc, field, score }) => hit(doc, field, score, terms))) };
}
