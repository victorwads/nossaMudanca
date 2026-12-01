import type { HomeBox } from '@nossa-mudanca/planner-core';
import {
  BOX_PREFIXES,
  boxCodePrefix,
  formatBoxCode as formatPrefixedCode,
  parseBoxCode,
  transportForPrefix,
  type BoxPrefix,
  type BoxTransport,
} from '@nossa-mudanca/app-tools';

export { BOX_PREFIXES, type BoxPrefix, type BoxTransport };

/** Medidas externas da caixa, em centímetros. */
export interface BoxDimensions {
  widthCm: number;
  heightCm: number;
  depthCm: number;
}

export interface BoxItem {
  id: string;
  name: string;
  quantity: number;
  description: string;
  photoCount: number;
  createdAt: string;
}

export interface Box extends Pick<HomeBox, 'destinationRoomId' | 'placement'> {
  /** Código legível e único, ex.: CX-001. */
  code: string;
  /** Nome livre (ex.: "Panelas"), separado do código; vazio = sem nome. */
  name: string;
  sequence: number;
  category: string;
  dimensions: BoxDimensions | null;
  /** Caixa mãe (esta está dentro dela), mesma mudança; null = solta. */
  parentBoxCode: string | null;
  items: BoxItem[];
  /** Fotos soltas da caixa (as fotos dos itens contam em cada item). */
  photoCount: number;
  /** Áudios da caixa não removidos. */
  audioCount: number;
  /** Status gravado da revisão dos itens pela IA; null = nunca revisada. */
  aiReviewStatus: AiReviewStatus | null;
  /** Última mudança de mídia que pede revisão da IA (aiReview.contentChangedAt); null = desconhecida. */
  aiReviewChangedAt: string | null;
  /** Caixa fechada pelo usuário (docs/data-model.md, "Caixa fechada"); null = aberta. */
  closed: BoxClosed | null;
  /** Data da última etiqueta PD01; ausente em caixas sem etiqueta. */
  labeledAt?: string | undefined;
  /** uids de quem escreveu na caixa ou no conteúdo dela (docs/data-model.md, "Contribuidores"). */
  contributors: string[];
  /** Caixa frágil (docs/data-model.md, "Caixa frágil"): selo e etiqueta FRÁGIL. */
  fragile: boolean;
  /** Observação curta da caixa frágil (ex.: "Contém vidro"); vazio = sem observação. */
  fragileNote: string;
  /** Como a caixa vai (docs/data-model.md, "Prefixos e troca de código"): caminhão ou carro. */
  transport: BoxTransport;
  createdAt: string;
  updatedAt: string;
}

export type AiReviewStatus = 'pending' | 'validated';

/** `by` vazio é preenchido pelo repositório com o usuário atual ao salvar. */
export interface BoxClosed {
  at: string;
  by: string | null;
}

/** Prefixo padrão: CX (vai no caminhão). CR = carro, CI = caixa interna. */
export const BOX_CODE_PREFIX: BoxPrefix = 'CX';

export function formatBoxCode(sequence: number, prefix: BoxPrefix = BOX_CODE_PREFIX): string {
  if (!Number.isInteger(sequence) || sequence < 1) {
    throw new RangeError('A sequência da caixa deve ser um inteiro positivo.');
  }
  return formatPrefixedCode(sequence, prefix);
}

export function parseBoxSequence(code: string): number | null {
  return parseBoxCode(code)?.sequence ?? null;
}

/** Prefixo do código da caixa (CX para códigos fora do formato). */
export const prefixOf = (box: Pick<Box, 'code'>): BoxPrefix => boxCodePrefix(box.code);

/** Próxima sequência do prefixo (cada prefixo tem a sua). */
export function nextBoxSequence(
  boxes: readonly (Pick<Box, 'sequence'> & Partial<Pick<Box, 'code'>>)[],
  prefix: BoxPrefix = BOX_CODE_PREFIX,
): number {
  return (
    boxes
      .filter((box) => boxCodePrefix(box.code ?? '') === prefix)
      .reduce((max, box) => Math.max(max, box.sequence), 0) + 1
  );
}

export function createBox(
  sequence: number,
  now: string,
  dimensions: BoxDimensions | null = null,
  prefix: BoxPrefix = BOX_CODE_PREFIX,
): Box {
  return {
    transport: transportForPrefix(prefix),
    code: formatBoxCode(sequence, prefix),
    name: '',
    sequence,
    category: '',
    dimensions,
    parentBoxCode: null,
    items: [],
    photoCount: 0,
    audioCount: 0,
    aiReviewStatus: null,
    aiReviewChangedAt: null,
    closed: null,
    contributors: [],
    fragile: false,
    fragileNote: '',
    createdAt: now,
    updatedAt: now,
  };
}

export function setTransport(box: Box, transport: BoxTransport, now: string): Box {
  return transport === box.transport ? box : { ...box, transport, updatedAt: now };
}

/** Indicador na lista: caixa interna (CI ou dentro de outra), de carro (CR ou carro) ou normal. */
export type BoxKind = 'truck' | 'car' | 'internal';

export function boxKind(box: Pick<Box, 'code' | 'transport' | 'parentBoxCode'>): BoxKind {
  const prefix = boxCodePrefix(box.code);
  if (prefix === 'CI' || box.parentBoxCode) return 'internal';
  if (prefix === 'CR' || box.transport === 'car') return 'car';
  return 'truck';
}

/**
 * Prefixo sugerido pelos dados da caixa: dentro de outra deve ser CI; no carro, CR; null quando
 * o código já combina.
 */
export function suggestedPrefix(
  box: Pick<Box, 'code' | 'transport' | 'parentBoxCode'>,
): BoxPrefix | null {
  const prefix = boxCodePrefix(box.code);
  if (box.parentBoxCode) return prefix === 'CI' ? null : 'CI';
  if (box.transport === 'car') return prefix === 'CR' ? null : 'CR';
  return null;
}

/** Inclui o usuário nos contribuidores (reflexo local do arrayUnion gravado pelo repositório). */
export function withContributor(box: Box, uid: string | null): Box {
  if (!uid || box.contributors.includes(uid)) return box;
  return { ...box, contributors: [...box.contributors, uid] };
}

/** Grupo na lista: 0 = aberta com itens, 1 = vazia (sem itens), 2 = fechada. */
const listGroup = (box: Pick<Box, 'closed' | 'items'>) =>
  box.closed ? 2 : box.items.length > 0 ? 0 : 1;

/**
 * Ordem da lista (docs/data-model.md): abertas com itens, vazias e fechadas; em cada grupo,
 * a mais recentemente alterada primeiro (empate: código mais novo primeiro).
 */
export function compareBoxes(
  a: Pick<Box, 'closed' | 'items' | 'updatedAt' | 'sequence'>,
  b: Pick<Box, 'closed' | 'items' | 'updatedAt' | 'sequence'>,
): number {
  return (
    listGroup(a) - listGroup(b) || b.updatedAt.localeCompare(a.updatedAt) || b.sequence - a.sequence
  );
}

/** Filtros combináveis da lista; cada um tem dois estados e `null` (desligado). */
export interface BoxFilters {
  /** Minhas (contribuí) ou dos outros (não contribuí). */
  owner: 'mine' | 'others' | null;
  /** Abertas ou fechadas. */
  status: 'open' | 'closed' | null;
  /** Sem itens cadastrados ou com itens. */
  content: 'empty' | 'filled' | null;
  /** Sem etiqueta (`labeledAt` ausente) ou etiquetadas. */
  label: 'unlabeled' | 'labeled' | null;
}

export const NO_BOX_FILTERS: BoxFilters = { owner: null, status: null, content: null, label: null };

/** Estados de cada filtro na ordem do clique: desligado → A → B → desligado. */
export const BOX_FILTER_CYCLES = {
  owner: ['mine', 'others'],
  status: ['open', 'closed'],
  content: ['empty', 'filled'],
  label: ['unlabeled', 'labeled'],
} as const satisfies { [Key in keyof BoxFilters]: readonly NonNullable<BoxFilters[Key]>[] };

/** Próximo estado do filtro ao clicar. */
export function nextBoxFilter<Key extends keyof BoxFilters>(
  key: Key,
  current: BoxFilters[Key],
): BoxFilters[Key] {
  const states: readonly unknown[] = BOX_FILTER_CYCLES[key];
  const index = current === null ? -1 : states.indexOf(current);
  return (states[index + 1] ?? null) as BoxFilters[Key];
}

export const hasBoxFilters = (filters: BoxFilters) => Object.values(filters).some(Boolean);

export function matchesBoxFilters(
  box: Pick<Box, 'contributors' | 'closed' | 'items' | 'labeledAt'>,
  filters: BoxFilters,
  uid: string | null,
) {
  if (filters.status === 'open' && box.closed) return false;
  if (filters.status === 'closed' && !box.closed) return false;
  if (filters.content === 'empty' && box.items.length > 0) return false;
  if (filters.content === 'filled' && box.items.length === 0) return false;
  if (filters.label === 'unlabeled' && box.labeledAt) return false;
  if (filters.label === 'labeled' && !box.labeledAt) return false;
  const mine = !!uid && box.contributors.includes(uid);
  if (filters.owner === 'mine') return mine;
  return filters.owner !== 'others' || !mine;
}

export function totalUnits(box: Pick<Box, 'items'>): number {
  return box.items.reduce((sum, item) => sum + item.quantity, 0);
}

const normalize = (text: string) => text.trim().replace(/\s+/g, ' ');
const sameName = (a: string, b: string) =>
  normalize(a).localeCompare(normalize(b), 'pt-BR', { sensitivity: 'base' }) === 0;

/** Adiciona um item; se já existir item com o mesmo nome, soma as quantidades. */
export function addItem(
  box: Box,
  input: { name: string; quantity: number },
  now: string,
  newId: () => string,
): Box {
  return upsertItem(box, input, now, newId).box;
}

/** Como `addItem`, devolvendo também o item criado ou alterado (para persistir só ele). */
export function upsertItem(
  box: Box,
  input: { name: string; quantity: number },
  now: string,
  newId: () => string,
): { box: Box; item: BoxItem } {
  const name = normalize(input.name);
  if (!name) throw new RangeError('O item precisa de um nome.');
  if (!Number.isInteger(input.quantity) || input.quantity < 1) {
    throw new RangeError('A quantidade deve ser um inteiro positivo.');
  }
  const existing = box.items.find((item) => sameName(item.name, name));
  const item: BoxItem = existing
    ? { ...existing, quantity: existing.quantity + input.quantity }
    : {
        id: newId(),
        name,
        quantity: input.quantity,
        description: '',
        photoCount: 0,
        createdAt: now,
      };
  const items = existing
    ? box.items.map((candidate) => (candidate.id === item.id ? item : candidate))
    : [...box.items, item];
  return { box: { ...box, items, updatedAt: now }, item };
}

export function updateItem(
  box: Box,
  itemId: string,
  patch: Partial<Pick<BoxItem, 'name' | 'description' | 'photoCount'>>,
  now: string,
): Box {
  return {
    ...box,
    items: box.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    updatedAt: now,
  };
}

/** Altera a quantidade; zero ou menos remove o item. */
export function changeItemQuantity(box: Box, itemId: string, quantity: number, now: string): Box {
  if (quantity < 1) return removeItem(box, itemId, now);
  return {
    ...box,
    items: box.items.map((item) => (item.id === itemId ? { ...item, quantity } : item)),
    updatedAt: now,
  };
}

export function removeItem(box: Box, itemId: string, now: string): Box {
  return { ...box, items: box.items.filter((item) => item.id !== itemId), updatedAt: now };
}

export function setName(box: Box, name: string, now: string): Box {
  const value = normalize(name);
  return value === box.name ? box : { ...box, name: value, updatedAt: now };
}

/** Renomeia o item; nome vazio ou igual devolve a mesma caixa. */
export function renameItem(box: Box, itemId: string, name: string, now: string): Box {
  const value = normalize(name);
  const item = box.items.find((candidate) => candidate.id === itemId);
  if (!value || !item || item.name === value) return box;
  return updateItem(box, itemId, { name: value }, now);
}

/** Nome para exibição: o nome dado ou, sem nome, o código. */
export function boxDisplayName(box: Pick<Box, 'code' | 'name'>): string {
  return box.name || box.code;
}

/**
 * Revisão da IA para exibição: o status gravado ou, sem status, 'pending' se a caixa tem
 * fotos (da caixa ou de itens) ou áudios; caixa sem mídia nem status fica sem indicador.
 */
export function aiReviewOf(
  box: Pick<Box, 'aiReviewStatus' | 'photoCount' | 'audioCount' | 'items'>,
): AiReviewStatus | null {
  if (box.aiReviewStatus) return box.aiReviewStatus;
  const hasMedia =
    box.photoCount > 0 || box.audioCount > 0 || box.items.some((item) => item.photoCount > 0);
  return hasMedia ? 'pending' : null;
}

/** Atualiza contadores de mídia; mudança real volta a revisão da IA para pendente. */
export function setMediaCount(
  box: Box,
  counts: {
    photoCount?: number;
    audioCount?: number;
    itemPhotos?: { itemId: string; count: number };
  },
  now: string,
): Box {
  const { photoCount = box.photoCount, audioCount = box.audioCount, itemPhotos } = counts;
  const items = box.items.map((item) =>
    itemPhotos?.itemId === item.id && item.photoCount !== itemPhotos.count
      ? { ...item, photoCount: itemPhotos.count }
      : item,
  );
  const changed =
    photoCount !== box.photoCount ||
    audioCount !== box.audioCount ||
    items.some((item, index) => item !== box.items[index]);
  if (!changed) return box;
  return {
    ...box,
    photoCount,
    audioCount,
    items,
    aiReviewStatus: 'pending',
    aiReviewChangedAt: now,
  };
}

/** Fecha (com data) ou reabre a caixa. */
export function setClosed(box: Box, closed: boolean, now: string): Box {
  if (closed === !!box.closed) return box;
  return { ...box, closed: closed ? { at: now, by: null } : null, updatedAt: now };
}

/** Sugestões rápidas para a observação da caixa frágil (chaves de tradução). */
export const FRAGILE_NOTE_SUGGESTIONS = ['glass', 'dishes', 'electronics'] as const;
export type FragileNoteSuggestion = (typeof FRAGILE_NOTE_SUGGESTIONS)[number];

export const MAX_FRAGILE_NOTE_CHARS = 80;

/** Marca ou desmarca a caixa como frágil (a observação é mantida para quando voltar a marcar). */
export function setFragile(box: Box, fragile: boolean, now: string): Box {
  return fragile === box.fragile ? box : { ...box, fragile, updatedAt: now };
}

/** Observação da caixa frágil; preencher a observação também marca a caixa como frágil. */
export function setFragileNote(box: Box, note: string, now: string): Box {
  const value = Array.from(normalize(note)).slice(0, MAX_FRAGILE_NOTE_CHARS).join('');
  if (value === box.fragileNote && (box.fragile || !value)) return box;
  return { ...box, fragileNote: value, fragile: box.fragile || !!value, updatedAt: now };
}

export function setCategory(box: Box, category: string, now: string): Box {
  const value = normalize(category);
  return value === box.category ? box : { ...box, category: value, updatedAt: now };
}

export function setDimensions(box: Box, dimensions: BoxDimensions | null, now: string): Box {
  return { ...box, dimensions, updatedAt: now };
}

export type ParentBoxProblem = 'self' | 'cycle';

/**
 * Caixa dentro de caixa: `code` não pode ficar dentro de si mesma nem de uma caixa que já está
 * (direta ou indiretamente) dentro dela. `parentOf` devolve a mãe atual de cada caixa.
 */
export function parentBoxProblem(
  code: string,
  parentCode: string | null,
  parentOf: (code: string) => string | null | undefined,
): ParentBoxProblem | null {
  if (!parentCode) return null;
  if (parentCode === code) return 'self';
  const seen = new Set<string>();
  let current: string | null | undefined = parentCode;
  while (current && !seen.has(current)) {
    if (current === code) return 'cycle';
    seen.add(current);
    current = parentOf(current);
  }
  return null;
}

/** Mãe de cada caixa, com `box` (talvez recém-editada) por cima da lista carregada. */
const parentLookup = (box: Pick<Box, 'code' | 'parentBoxCode'>, boxes: readonly Box[]) => {
  const parents = new Map(boxes.map((candidate) => [candidate.code, candidate.parentBoxCode]));
  parents.set(box.code, box.parentBoxCode);
  return (code: string) => parents.get(code);
};

/** Caixas em que `box` pode ser colocada (sem ela mesma e sem as que estão dentro dela). */
export function parentCandidates(box: Pick<Box, 'code' | 'parentBoxCode'>, boxes: readonly Box[]) {
  const parentOf = parentLookup(box, boxes);
  return [...boxes]
    .sort((a, b) => a.sequence - b.sequence)
    .filter((candidate) => parentBoxProblem(box.code, candidate.code, parentOf) === null);
}

/** Coloca a caixa dentro de outra (ou tira, com null), validando a própria caixa e ciclos. */
export function setParentBox(
  box: Box,
  parentCode: string | null,
  boxes: readonly Box[],
  now: string,
): { ok: true; box: Box } | { ok: false; error: ParentBoxProblem } {
  const value = parentCode === '' ? null : parentCode;
  if (value === box.parentBoxCode) return { ok: true, box };
  const error = parentBoxProblem(box.code, value, parentLookup(box, boxes));
  if (error) return { ok: false, error };
  return { ok: true, box: { ...box, parentBoxCode: value, updatedAt: now } };
}

/** Caixas que estão diretamente dentro de `code`, em ordem de código. */
export function childBoxesOf(code: string, boxes: readonly Box[]): Box[] {
  return boxes
    .filter((candidate) => candidate.parentBoxCode === code && candidate.code !== code)
    .sort((a, b) => a.sequence - b.sequence);
}

export type DimensionsInput = Record<'width' | 'height' | 'depth', string>;
export type DimensionsResult =
  { ok: true; value: BoxDimensions | null } | { ok: false; error: 'incomplete' | 'invalid' };

/** Valida medidas digitadas: todas vazias (sem medidas) ou todas números positivos. */
export function parseDimensions(input: DimensionsInput): DimensionsResult {
  const raw = [input.width, input.height, input.depth].map((value) =>
    value.trim().replace(',', '.'),
  );
  if (raw.every((value) => value === '')) return { ok: true, value: null };
  if (raw.some((value) => value === '')) return { ok: false, error: 'incomplete' };
  const [widthCm, heightCm, depthCm] = raw.map(Number) as [number, number, number];
  if (![widthCm, heightCm, depthCm].every((value) => Number.isFinite(value) && value > 0)) {
    return { ok: false, error: 'invalid' };
  }
  return { ok: true, value: { widthCm, heightCm, depthCm } };
}

export function dimensionsToInput(dimensions: BoxDimensions | null): DimensionsInput {
  if (!dimensions) return { width: '', height: '', depth: '' };
  return {
    width: String(dimensions.widthCm),
    height: String(dimensions.heightCm),
    depth: String(dimensions.depthCm),
  };
}

/**
 * Interpreta o texto digitado: um número no início vira a quantidade.
 * Ex.: "2 cabos HDMI" → { quantity: 2, name: "cabos HDMI" }; "3x copos" → 3 copos.
 */
export function parseItemInput(text: string): { name: string; quantity: number | null } {
  const match = /^\s*(\d+)(?:\s*[x×]\s+|\s+)(.+)$/i.exec(text);
  if (!match?.[1] || !match[2]?.trim()) return { name: normalize(text), quantity: null };
  const quantity = Number(match[1]);
  if (quantity < 1) return { name: normalize(text), quantity: null };
  return { name: normalize(match[2]), quantity };
}

/** Busca simples por código, nome, categoria ou nome de item (sem diferenciar acentos). */
export function matchesBoxQuery(box: Box, query: string): boolean {
  const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  const needle = fold(query.trim());
  if (!needle) return true;
  return [box.code, box.name, box.category, ...box.items.map((item) => item.name)].some((text) =>
    fold(text).includes(needle),
  );
}

/**
 * Dados da etiqueta: o nome da caixa (quando houver) vai na linha de categoria,
 * antes da categoria, sem alterar o módulo de etiquetas.
 */
export function toLabelSource(box: Box): {
  code: string;
  category: string;
  items: readonly { name: string; quantity: number }[];
  fragile: { note: string } | null;
} {
  const category = [box.name, box.category].filter(Boolean).join(' · ');
  return {
    code: box.code,
    category,
    items: box.items,
    fragile: box.fragile ? { note: box.fragileNote } : null,
  };
}
