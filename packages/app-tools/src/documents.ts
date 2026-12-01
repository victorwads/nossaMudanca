/**
 * Leitura dos documentos do Firestore e regras puras das ferramentas, iguais no backend
 * (Admin SDK) e no front (Firestore Web): os adaptadores só leem/gravam e delegam aqui.
 * Espelha docs/data-model.md.
 */
import { boxPlacementSchema, DEFAULT_BOX_CM, DEFAULT_TRUCK, encodeFurniture, furnitureTransportOf, parseApartmentPlan } from '@nossa-mudanca/planner-core';
import { conflict, invalid, notFound } from './errors.js';
import { mcpMediaSource, readMediaSource } from './mediaSource.js';
import { BOX_PREFIXES, boxCodePrefix, parseAudioPath, parsePhotoPath, type BoxPrefix } from './paths.js';
import { furnitureSearchEntry } from './furnitureSearch.js';
import { normalizeName } from './text.js';
import type { FurnitureView, RoomSummary } from './types.js';
import type { ToolInput } from './tools.js';
import { TRUCK_PRESETS, truckPresetOf } from './truck.js';
import {
  PENDING_KINDS,
  type AiReview,
  type ApartmentPlanView,
  type Audio,
  type Box,
  type BoxTransport,
  type BoxForReview,
  type Furniture,
  type Item,
  type Move,
  type MoveLocation,
  type MoveSummary,
  type PendingCounts,
  type PendingKind,
  type PendingMedia,
  type Photo,
  type TruckPlanView,
} from './types.js';

export type DocData = Record<string, unknown>;

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/** Mensagens de erro iguais nos dois lados. */
export const toolErrors = {
  moveNotFound: () => notFound('Mudança não encontrada.'),
  boxNotFound: (code: string) => notFound(`Caixa ${code} não encontrada.`),
  parentBoxNotFound: (code: string) => notFound(`Caixa mãe ${code} não encontrada.`),
  boxRenamed: (code: string, renamedTo: string) =>
    notFound(`A caixa ${code} agora é ${renamedTo} (código trocado); use ${renamedTo}.`),
  samePrefix: (code: string) => invalid(`A caixa ${code} já usa esse prefixo.`),
  codeChangeInProgress: (code: string, to: string) =>
    conflict(`A troca de código de ${code} para ${to} está em andamento; repita com o prefixo de ${to} para concluir.`),
  codeChangeConflict: (code: string) => conflict(`A caixa ${code} mudou várias vezes durante a troca de código; tente de novo.`),
  boxInsideItself: () => invalid('Uma caixa não pode estar dentro dela mesma.'),
  boxCycle: (parent: string, code: string) => invalid(`${parent} já está dentro de ${code}; isso criaria um ciclo.`),
  itemNotFound: () => notFound('Item não encontrado.'),
  invalidPhotoPath: () => invalid('Caminho de foto inválido.'),
  photoNotFound: () => notFound('Foto não encontrada.'),
  emptyImage: () => invalid('Imagem vazia ou base64 inválido.'),
  imageTooLarge: () => invalid('Imagem maior que 10 MB.'),
  invalidAudioPath: () => invalid('Caminho de áudio inválido.'),
  audioNotFound: () => notFound('Áudio não encontrado.'),
  reviewOutdated: () => conflict('A caixa recebeu mídia nova depois da sua leitura; revise de novo.'),
  roomNotFound: () => notFound('Cômodo não encontrado.'),
  furnitureNotFound: () => notFound('Móvel não encontrado.'),
  noPlan: () => invalid('Ainda não há planta: crie um cômodo com home_upsert_room ou importe a planta no app.'),
  invalidPlan: (errors: string[]) => invalid('Planta inválida: ' + errors.join('; ')),
};

const str = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const num = (value: unknown, fallback = 0) => (typeof value === 'number' ? value : fallback);
export { str as readString, num as readNumber };

/** Erro de caixa ausente ou removida; a lápide de troca de código aponta o código novo. */
export function missingBoxError(code: string, data: DocData | undefined) {
  const renamedTo = typeof data?.renamedTo === 'string' && data.renamedTo ? data.renamedTo : null;
  return renamedTo ? toolErrors.boxRenamed(code, renamedTo) : toolErrors.boxNotFound(code);
}

/** Somente membros acessam. */
export function isMember(data: DocData | undefined, uid: string): boolean {
  return Array.isArray(data?.members) && data.members.includes(uid);
}

/** Exclusão lógica (docs/data-model.md): deletedAt presente = removido. */
export const isDeleted = (data: DocData | undefined) => data?.deleted === true || typeof data?.deletedAt === 'string';

function toLocation(value: unknown): MoveLocation | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const data = value as DocData;
  return { address: str(data.address), scheduledAt: str(data.scheduledAt) };
}

export function toMove(id: string, data: DocData = {}): Move {
  const origin = toLocation(data.origin);
  const destination = toLocation(data.destination);
  return {
    id,
    name: str(data.name),
    ...(typeof data.notes === 'string' ? { notes: data.notes } : {}),
    members: Array.isArray(data.members) ? (data.members as string[]) : [],
    memberProfiles: (data.memberProfiles as Move['memberProfiles'] | undefined) ?? {},
    createdBy: str(data.createdBy),
    lastBoxSequence: num(data.lastBoxSequence),
    boxSequences: boxSequencesOf(data),
    ...(origin ? { origin } : {}),
    ...(destination ? { destination } : {}),
  };
}

/** Campos de localização (origem/destino) depois de aplicar só o que veio no patch. */
/** Localização como chega na entrada (zod: campos opcionais podem vir undefined). */
type LocationInput = { address?: string | undefined; scheduledAt?: string | undefined };

export function mergeLocation(current: unknown, patch?: LocationInput) {
  return { address: '', scheduledAt: '', ...toLocation(current), ...defined(patch ?? {}) };
}

/** Documento de uma nova mudança (createdAt fica por conta do adaptador). */
export function newMoveDocument(
  ctx: { uid: string; name?: string; photoURL?: string },
  input: { name: string } & Pick<ToolInput<'move_upsert'>, 'origin' | 'destination' | 'notes'>,
): DocData {
  const location = (value?: LocationInput) => ({ address: value?.address ?? '', scheduledAt: value?.scheduledAt ?? '' });
  const profile = { name: ctx.name || 'Membro', ...(ctx.photoURL ? { photoURL: ctx.photoURL } : {}) };
  return {
    name: normalizeName(input.name),
    origin: location(input.origin),
    destination: location(input.destination),
    ...(input.notes ? { notes: input.notes } : {}),
    members: [ctx.uid],
    memberProfiles: { [ctx.uid]: profile },
    createdBy: ctx.uid,
    lastBoxSequence: 0,
    boxSequences: { CX: 0, CR: 0, CI: 0 },
  };
}

/** Patch de move_update: members, memberProfiles e createdBy nunca mudam por aqui. */
export function moveUpdatePatch(current: DocData, input: ToolInput<'move_upsert'>, touch: DocData): DocData {
  const patch: DocData = { ...touch };
  if (input.name !== undefined) patch.name = normalizeName(input.name);
  if (input.origin) patch.origin = mergeLocation(current.origin, input.origin);
  if (input.destination) patch.destination = mergeLocation(current.destination, input.destination);
  if (input.notes !== undefined) patch.notes = input.notes;
  return patch;
}

export function toAiReview(value: unknown): AiReview | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as DocData;
  if (data.status !== 'pending' && data.status !== 'validated') return null;
  return {
    status: data.status,
    ...(typeof data.validatedAt === 'string' ? { validatedAt: data.validatedAt } : {}),
    ...(data.validatedBy === 'ai' ? { validatedBy: 'ai' as const } : {}),
    ...(typeof data.contentChangedAt === 'string' ? { contentChangedAt: data.contentChangedAt } : {}),
  };
}

/** uids únicos, na ordem, ignorando vazios e não-strings. */
function uniqueUids(values: readonly unknown[]): string[] {
  return [...new Set(values.filter((value): value is string => typeof value === 'string' && value !== ''))];
}

/**
 * Contribuidores da caixa: o campo `contributors` somado a createdBy/updatedBy/closed.by (caixas
 * antigas, gravadas antes do campo, derivam deles) e a uids extras (itens, fotos, áudios).
 */
export function contributorsOf(data: DocData = {}, extra: readonly unknown[] = []): string[] {
  const stored = Array.isArray(data.contributors) ? data.contributors : [];
  const closedBy = data.closed && typeof data.closed === 'object' ? (data.closed as DocData).by : undefined;
  return uniqueUids([data.createdBy, ...stored, data.updatedBy, closedBy, ...extra]);
}

/**
 * Caixa antiga (sem `contributors` gravado): os uids derivados, para irem no mesmo arrayUnion da
 * primeira regravação e não se perderem (updatedBy é sobrescrito). Caixa nova: nada.
 */
export function contributorSeed(data: DocData = {}): string[] {
  return Array.isArray(data.contributors) ? [] : contributorsOf(data);
}

/** Contribuidores de uma caixa varrida (inclui quem editou itens e enviou fotos/áudios). */
export function scannedContributors(box: Box, items: readonly Pick<Item, 'updatedBy'>[], media: readonly { uploadedBy: string }[]) {
  return uniqueUids([...box.contributors, ...items.map((item) => item.updatedBy), ...media.map((m) => m.uploadedBy)]);
}

/**
 * Campos gravados na caixa em toda escrita de usuário nela ou no conteúdo dela: updatedAt/updatedBy
 * e o uid em `contributors` (arrayUnion do SDK de cada lado), no mesmo batch da escrita.
 */
export function boxTouch(
  touch: { updatedAt: string; updatedBy: string },
  arrayUnion: (...uids: string[]) => unknown,
  seed: readonly string[] = [],
): DocData {
  return { ...touch, contributors: arrayUnion(...uniqueUids([...seed, touch.updatedBy])) };
}

/** Caixa como fica depois de um patch com boxTouch (sem o sentinel do arrayUnion). */
export function toTouchedBox(current: DocData, patch: DocData, uid: string): Box {
  return toBox({ ...current, ...patch, contributors: contributorsOf(current, [uid]) });
}

export function boxDestinationFields(data: DocData): Pick<Box, 'destinationRoomId' | 'placement'> {
  const destinationRoomId = str(data.destinationRoomId);
  const placement = boxPlacementSchema.safeParse(data.placement);
  return {
    ...(destinationRoomId ? { destinationRoomId } : {}),
    ...(placement.success ? { placement: placement.data } : {}),
  };
}

export function boxDestinationPatch(data: DocData, destinationRoomId: string | null) {
  const current = boxDestinationFields(data);
  return {
    destinationRoomId,
    ...(current.placement?.auto && current.destinationRoomId !== (destinationRoomId ?? undefined)
      ? { placement: null }
      : {}),
  };
}

export function validateBoxDestination(plan: DocData | undefined, roomId: string) {
  if (!toRawPlan(plan)?.rooms.some((room) => room.id === roomId && room.enabled !== false))
    throw toolErrors.roomNotFound();
}

export function toBox(data: DocData = {}): Box {
  const legacyItems = Array.isArray(data.items) ? data.items.length : undefined;
  const labeledAt = isoDate(data.labeledAt);
  return {
    code: str(data.code),
    sequence: num(data.sequence),
    name: str(data.name),
    category: str(data.category),
    dimensions: (data.dimensions as Box['dimensions'] | undefined) ?? null,
    ...boxDestinationFields(data),
    labeled: labeledAt !== null,
    labeledAt,
    parentBoxCode: typeof data.parentBoxCode === 'string' && data.parentBoxCode ? data.parentBoxCode : null,
    itemCount: legacyItems ?? num(data.itemCount),
    photoCount: num(data.photoCount),
    audioCount: num(data.audioCount),
    aiReview: toAiReview(data.aiReview),
    contributors: contributorsOf(data),
    fragile: data.fragile === true,
    fragileNote: typeof data.fragileNote === 'string' && data.fragileNote.trim() ? data.fragileNote : null,
    transport: transportOf(data),
    renamedFrom: typeof data.renamedFrom === 'string' && data.renamedFrom ? data.renamedFrom : null,
    renamedTo: typeof data.renamedTo === 'string' && data.renamedTo ? data.renamedTo : null,
    createdAt: str(data.createdAt),
    updatedAt: str(data.updatedAt),
    ...(typeof data.updatedBy === 'string' ? { updatedBy: data.updatedBy } : {}),
  };
}

// ---- Prefixos, sequências e transporte (docs/data-model.md, "Prefixos e troca de código") ----

/** Sequências por prefixo; `lastBoxSequence` (legado) conta como CX até ser migrado. */
export function boxSequencesOf(data: DocData = {}): Record<BoxPrefix, number> {
  const stored = data.boxSequences && typeof data.boxSequences === 'object' ? (data.boxSequences as DocData) : {};
  const sequences = Object.fromEntries(BOX_PREFIXES.map((prefix) => [prefix, num(stored[prefix])])) as Record<BoxPrefix, number>;
  sequences.CX = Math.max(sequences.CX, num(data.lastBoxSequence));
  return sequences;
}

/** Patch da mudança ao usar `sequence` em `prefix` (CX também mantém lastBoxSequence p/ clientes antigos). */
export function boxSequencePatch(prefix: BoxPrefix, sequence: number): DocData {
  return { [`boxSequences.${prefix}`]: sequence, ...(prefix === 'CX' ? { lastBoxSequence: sequence } : {}) };
}

/** Transporte padrão do prefixo: CR vai no carro; CX e CI, no caminhão (CI vai dentro da mãe). */
export const transportForPrefix = (prefix: BoxPrefix): BoxTransport => (prefix === 'CR' ? 'car' : 'truck');

/** Transporte gravado; sem o campo, deriva do prefixo do código. */
export function transportOf(data: DocData = {}): BoxTransport {
  if (data.transport === 'car' || data.transport === 'truck') return data.transport;
  return transportForPrefix(boxCodePrefix(str(data.code)));
}

/**
 * Entra na carga do caminhão: só caixas de primeiro nível (sem caixa mãe), com transporte
 * caminhão e que não são de carro (CR) nem internas (CI).
 */
export function goesInTruck(data: DocData = {}): boolean {
  const prefix = boxCodePrefix(str(data.code));
  const hasParent = typeof data.parentBoxCode === 'string' && data.parentBoxCode !== '';
  return !isDeleted(data) && !hasParent && prefix === 'CX' && transportOf(data) === 'truck';
}

/** O código CR manda no destino; caixas aninhadas não contam duas vezes. */
export function goesInCar(data: DocData = {}): boolean {
  const hasParent = typeof data.parentBoxCode === 'string' && data.parentBoxCode !== '';
  return !isDeleted(data) && !hasParent && boxCodePrefix(str(data.code)) === 'CR';
}

/** Documento de uma nova caixa (aiReview só é gravado quando entra mídia ou a IA valida). */
export function newBox(sequence: number, code: string, input: ToolInput<'boxes_create_box'>, now: string, uid: string) {
  const box: Box = {
    code,
    sequence,
    name: normalizeName(input.name ?? ''),
    category: normalizeName(input.category ?? ''),
    dimensions: input.dimensions ?? null,
    parentBoxCode: null,
    itemCount: 0,
    photoCount: 0,
    audioCount: 0,
    aiReview: null,
    contributors: [uid],
    fragile: false,
    fragileNote: null,
    labeled: false,
    labeledAt: null,
    transport: transportForPrefix(boxCodePrefix(code)),
    renamedFrom: null,
    renamedTo: null,
    createdAt: now,
    updatedAt: now,
    updatedBy: uid,
  };
  // aiReview e frágil só são gravados quando mudam (ausente = sem revisão / não frágil).
  const {
    aiReview: _aiReview,
    fragile: _fragile,
    fragileNote: _fragileNote,
    labeled: _labeled,
    labeledAt: _labeledAt,
    renamedFrom: _renamedFrom,
    renamedTo: _renamedTo,
    ...fields
  } = box;
  return { box, document: { ...fields, createdBy: uid } };
}

/** Patch de boxes_update_box sem parentBoxCode (tratado à parte, com validação de ciclos). */
export function boxUpdatePatch(input: ToolInput<'boxes_update_box'>, touch: DocData): DocData {
  const patch: DocData = { ...touch };
  if (input.name !== undefined) patch.name = normalizeName(input.name);
  if (input.category !== undefined) patch.category = normalizeName(input.category);
  if (input.dimensions !== undefined) patch.dimensions = input.dimensions;
  if (input.fragile !== undefined) patch.fragile = input.fragile;
  if (input.fragileNote !== undefined) patch.fragileNote = input.fragileNote?.trim() || null;
  if (input.transport !== undefined) patch.transport = input.transport;
  return patch;
}

/** Sem aiReview gravado e com fotos/áudios, a caixa conta como pendente (docs/data-model.md). */
export function effectiveReview(stored: AiReview | null, hasMedia: boolean): AiReview | null {
  return stored ?? (hasMedia ? { status: 'pending' } : null);
}

/** Campos gravados na caixa quando uma foto/áudio entra ou sai. */
export const contentChanged = (now: string) => ({ 'aiReview.status': 'pending', 'aiReview.contentChangedAt': now, updatedAt: now });

/** Nova revisão validada pela IA; recusa se chegou mídia depois da leitura dela. */
export function validatedReview(stored: unknown, expectedContentChangedAt: string | null | undefined, now: string): AiReview {
  const changedAt = toAiReview(stored)?.contentChangedAt;
  if (expectedContentChangedAt !== undefined && (changedAt ?? null) !== expectedContentChangedAt)
    throw toolErrors.reviewOutdated();
  return { status: 'validated', validatedAt: now, validatedBy: 'ai', ...(changedAt ? { contentChangedAt: changedAt } : {}) };
}

export function toItem(id: string, data: DocData = {}, fallbackDate = ''): Item {
  return {
    id,
    name: str(data.name),
    quantity: num(data.quantity, 1),
    description: str(data.description),
    photoCount: num(data.photoCount),
    createdAt: str(data.createdAt, fallbackDate),
    updatedAt: str(data.updatedAt, str(data.createdAt, fallbackDate)),
    ...(typeof data.updatedBy === 'string' ? { updatedBy: data.updatedBy } : {}),
  };
}

/** Patch de boxes_upsert_item. */
export function itemUpdatePatch(input: Pick<ToolInput<'boxes_upsert_item'>, 'name' | 'quantity' | 'description'>, touch: DocData): DocData {
  const patch: DocData = { ...touch };
  if (input.name !== undefined) patch.name = normalizeName(input.name);
  if (input.quantity !== undefined) patch.quantity = input.quantity;
  if (input.description !== undefined) patch.description = input.description;
  return patch;
}

/** Item novo de boxes_upsert_item (sem o id no documento). */
export function newItem(id: string, input: { name: string; quantity: number; description?: string | undefined }, touch: { updatedAt: string; updatedBy: string }) {
  const item: Item = {
    id,
    name: normalizeName(input.name),
    quantity: input.quantity,
    description: input.description ?? '',
    photoCount: 0,
    createdAt: touch.updatedAt,
    ...touch,
  };
  const { id: _id, ...document } = item;
  return { item, document };
}

/** boxes_upsert_item com item de mesmo nome: soma a quantidade. */
export function mergedItemPatch(current: Item, input: { name: string; quantity: number; description?: string | undefined }, touch: DocData) {
  return {
    quantity: current.quantity + input.quantity,
    ...(input.description ? { description: input.description } : {}),
    ...touch,
  };
}

export function toPhoto(path: string, id: string, data: DocData = {}): Photo {
  const location = parsePhotoPath(path);
  if (!location) throw new Error('Caminho de foto inesperado: ' + path);
  const describedSource = readMediaSource(data.describedSource);
  const extractedSource = readMediaSource(data.extractedSource);
  const description = typeof data.description === 'string' && data.description ? data.description : null;
  return {
    id,
    path,
    moveId: location.moveId,
    boxCode: location.boxCode,
    ...(location.itemId ? { itemId: location.itemId } : {}),
    storagePath: str(data.storagePath),
    contentType: str(data.contentType),
    ...(typeof data.width === 'number' ? { width: data.width } : {}),
    ...(typeof data.height === 'number' ? { height: data.height } : {}),
    description,
    ...(data.describedBy === 'user' || data.describedBy === 'ai' ? { describedBy: data.describedBy } : {}),
    ...(typeof data.describedAt === 'string' ? { describedAt: data.describedAt } : {}),
    ...(describedSource ? { describedSource } : {}),
    extractedText: typeof data.extractedText === 'string' ? data.extractedText : null,
    ...(data.extractedBy === 'user' || data.extractedBy === 'ai' ? { extractedBy: data.extractedBy } : {}),
    ...(typeof data.extractedAt === 'string' ? { extractedAt: data.extractedAt } : {}),
    ...(extractedSource ? { extractedSource } : {}),
    uploadedBy: str(data.uploadedBy),
    createdAt: str(data.createdAt),
  };
}

/** Documento de foto enviada pela IA (boxes_upload_photo). */
export function newPhotoDocument(
  input: Pick<ToolInput<'boxes_upload_photo'>, 'contentType' | 'description'>,
  storagePath: string,
  sizeBytes: number,
  uid: string,
  now: string,
): DocData {
  return {
    storagePath,
    contentType: input.contentType,
    sizeBytes,
    description: input.description || null,
    ...(input.description ? { describedBy: 'ai', describedAt: now, describedSource: mcpMediaSource(now) } : {}),
    uploadedBy: uid,
    createdAt: now,
    updatedAt: now,
  };
}

export function toAudio(path: string, id: string, data: DocData = {}): Audio {
  const location = parseAudioPath(path);
  if (!location) throw new Error('Caminho de áudio inesperado: ' + path);
  const transcribedSource = readMediaSource(data.transcribedSource);
  return {
    id,
    path,
    moveId: location.moveId,
    boxCode: location.boxCode,
    storagePath: str(data.storagePath),
    contentType: str(data.contentType),
    durationMs: num(data.durationMs),
    sizeBytes: num(data.sizeBytes),
    transcript: typeof data.transcript === 'string' && (data.transcript || data.transcribedBy === 'ai') ? data.transcript : null,
    ...(data.transcribedBy === 'user' || data.transcribedBy === 'ai' ? { transcribedBy: data.transcribedBy } : {}),
    ...(typeof data.transcribedAt === 'string' ? { transcribedAt: data.transcribedAt } : {}),
    ...(transcribedSource ? { transcribedSource } : {}),
    uploadedBy: str(data.uploadedBy),
    createdAt: str(data.createdAt),
  };
}

/** Pendências de IA de uma foto: sem descrição, ou texto (OCR) nunca verificado (null). */
export function photoMissing(photo: Photo): PendingKind[] {
  const missing: PendingKind[] = [];
  if (!photo.description) missing.push('photo_description');
  if (photo.extractedText === null) missing.push('photo_text');
  return missing;
}

export const byCreation = (a: { createdAt: string }, b: { createdAt: string }) => a.createdAt.localeCompare(b.createdAt);
export const bySequence = (a: { sequence: number }, b: { sequence: number }) => a.sequence - b.sequence;

// ---- Varredura da mudança (contagens, pendências, revisão) ----

/** Tudo o que está vivo numa caixa. */
export interface ScannedBox {
  box: Box;
  closed: boolean;
  items: { item: Item; photos: Photo[] }[];
  photos: Photo[];
  audios: Audio[];
}

export type PendingEntry = Omit<PendingMedia, 'url' | 'urlExpiresAt'>;

/** Pendências de mídia (com a mídia correspondente, para emitir as URLs). */
export function collectPendingMedia(scan: ScannedBox[], kindsFilter?: PendingKind[]) {
  const kinds = new Set<PendingKind>(kindsFilter ?? PENDING_KINDS);
  const found: { entry: PendingEntry; media: Photo | Audio }[] = [];
  for (const { box, items, photos, audios } of scan) {
    const boxInfo = { boxCode: box.code, boxName: box.name };
    const addPhoto = (photo: Photo, item?: Item) => {
      const missing = photoMissing(photo).filter((kind) => kinds.has(kind));
      if (!missing.length) return;
      found.push({
        media: photo,
        entry: {
          kind: 'photo',
          path: photo.path,
          ...boxInfo,
          ...(item ? { itemId: item.id, itemName: item.name } : {}),
          missing,
          contentType: photo.contentType,
          createdAt: photo.createdAt,
        },
      });
    };
    photos.forEach((photo) => addPhoto(photo));
    items.forEach(({ item, photos: itemPhotos }) => itemPhotos.forEach((photo) => addPhoto(photo, item)));
    if (kinds.has('audio_transcript'))
      for (const audio of audios.filter((a) => a.transcript === null))
        found.push({
          media: audio,
          entry: {
            kind: 'audio',
            path: audio.path,
            ...boxInfo,
            missing: ['audio_transcript'],
            contentType: audio.contentType,
            createdAt: audio.createdAt,
          },
        });
  }
  return found;
}

const itemSummary = ({ item }: { item: Item }) => ({
  id: item.id,
  name: item.name,
  quantity: item.quantity,
  description: item.description,
});

/** Firestore guarda a criação como Timestamp; a edição pelo MCP usa string ISO. */
function isoDate(value: unknown): string | null {
  if (typeof value === 'string') return value || null;
  if (value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function') {
    const date: unknown = value.toDate();
    if (date instanceof Date && Number.isFinite(date.getTime())) return date.toISOString();
  }
  return null;
}

/** Só metadados e contagens de documentos vivos; nunca inclui o conteúdo das caixas. */
export function buildMoveSummary(
  moveId: string,
  data: DocData | undefined,
  scan: readonly ScannedBox[],
  apartmentExists: boolean,
  truckExists: boolean,
): MoveSummary {
  const { id, name, origin, destination, notes, members, memberProfiles, createdBy } = toMove(moveId, data);
  const pending: PendingCounts = { photo_description: 0, photo_text: 0, audio_transcript: 0 };
  const totals: MoveSummary['totals'] = {
    boxes: scan.length, boxesByPrefix: { CX: 0, CR: 0, CI: 0 }, boxesByTransport: { truck: 0, car: 0 },
    openBoxes: 0, closedBoxes: 0, fragileBoxes: 0, items: 0, photos: 0, audios: 0, pending, boxesNeedingReview: 0,
  };
  for (const { box, closed, items, photos, audios } of scan) {
    totals.boxesByPrefix[boxCodePrefix(box.code)] += 1;
    totals.boxesByTransport[box.transport] += 1;
    totals[closed ? 'closedBoxes' : 'openBoxes'] += 1;
    if (box.fragile) totals.fragileBoxes += 1;
    const allPhotos = [...photos, ...items.flatMap((entry) => entry.photos)];
    for (const photo of allPhotos) for (const kind of photoMissing(photo)) pending[kind] += 1;
    pending.audio_transcript += audios.filter((audio) => audio.transcript === null).length;
    totals.items += items.length;
    totals.photos += allPhotos.length;
    totals.audios += audios.length;
    if (effectiveReview(box.aiReview, allPhotos.length + audios.length > 0)?.status === 'pending') {
      totals.boxesNeedingReview += 1;
    }
  }
  return {
    move: {
      id, name, members, memberProfiles, createdBy,
      ...(origin ? { origin } : {}),
      ...(destination ? { destination } : {}),
      ...(notes !== undefined ? { notes } : {}),
      createdAt: isoDate(data?.createdAt), updatedAt: isoDate(data?.updatedAt),
    },
    totals,
    apartment: { exists: apartmentExists },
    truck: { exists: truckExists },
  };
}

/** Caixas com revisão de itens pendente, com o que a IA precisa para reconciliar. */
export function buildBoxesForReview(scan: ScannedBox[]): BoxForReview[] {
  const boxes: BoxForReview[] = [];
  for (const { box, items, photos, audios } of scan) {
    const itemPhotos = items.flatMap(({ item, photos: list }) => list.map((photo) => ({ photo, item })));
    const aiReview = effectiveReview(box.aiReview, photos.length + itemPhotos.length + audios.length > 0);
    if (aiReview?.status !== 'pending') continue;
    if (!photos.length && !itemPhotos.length && !audios.length) continue;
    if (photos.some((photo) => photoMissing(photo).length > 0) ||
        itemPhotos.some(({ photo }) => photoMissing(photo).length > 0) ||
        audios.some((audio) => audio.transcript === null)) continue;
    const photoView = (photo: Photo, item?: Item) => ({
      path: photo.path,
      ...(item ? { itemId: item.id, itemName: item.name } : {}),
      description: photo.description,
      extractedText: photo.extractedText,
      createdAt: photo.createdAt,
    });
    boxes.push({
      code: box.code,
      name: box.name,
      category: box.category,
      aiReview,
      expectedContentChangedAt: aiReview.contentChangedAt ?? null,
      items: items.map(itemSummary),
      audios: audios.map((audio) => ({ path: audio.path, transcript: audio.transcript, createdAt: audio.createdAt })),
      photos: [...photos.map((photo) => photoView(photo)), ...itemPhotos.map(({ photo, item }) => photoView(photo, item))],
    });
  }
  return boxes;
}

// ---- Planta do apartamento (moves/{id}/plans/apartment) ----

/** Documento `plans/apartment` como gravado (wallFootprints como { points }[]). */
export interface RawPlan extends DocData {
  rooms: DocData[];
  furniture: DocData[];
}

export function toRawPlan(data: DocData | undefined): RawPlan | null {
  if (!data || isDeleted(data)) return null;
  return {
    ...data,
    rooms: Array.isArray(data.rooms) ? (data.rooms as DocData[]) : [],
    furniture: Array.isArray(data.furniture) ? (data.furniture as DocData[]) : [],
  };
}

export function roomSummary(room: DocData): RoomSummary {
  return {
    id: str(room.id),
    name: str(room.name),
    kind: str(room.kind),
    x: num(room.x),
    y: num(room.y),
    width: num(room.width),
    depth: num(room.depth),
    ...(typeof room.enabled === 'boolean' ? { enabled: room.enabled } : {}),
    ...(typeof room.publishedArea === 'number' ? { publishedAreaSquareMeters: room.publishedArea } : {}),
  };
}

/** Móvel sem os campos de exclusão lógica. */
export function toFurniture(raw: DocData): Furniture {
  const { deletedAt: _deletedAt, deletedBy: _deletedBy, goesInTruck: _legacy, ...furniture } = raw;
  return { ...furniture, transport: furnitureTransportOf(raw) } as unknown as Furniture;
}

/** Valida o plano como o app o lê (sem móveis removidos), para não gravar algo que o app rejeite. */
export function validatePlan(raw: RawPlan): void {
  const result = parseApartmentPlan({
    ...raw,
    rooms: raw.rooms.map((room) =>
      Array.isArray(room.wallFootprints)
        ? { ...room, wallFootprints: (room.wallFootprints as { points: unknown }[]).map((f) => f.points) }
        : room,
    ),
    furniture: raw.furniture.filter((f) => !isDeleted(f)).map(toFurniture),
  });
  if (!result.ok) throw toolErrors.invalidPlan(result.errors);
}

/** Copia só os campos definidos (o Firestore não aceita undefined). */
export function defined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}

export function apartmentPlanView(exists: boolean, data: DocData | undefined): ApartmentPlanView {
  if (!exists || !data || isDeleted(data)) return { exists: false, name: '', rooms: [], furniture: [] };
  const rooms = (Array.isArray(data.rooms) ? (data.rooms as DocData[]) : []).map(roomSummary);
  const names = new Map(rooms.map(({ id, name }) => [id, name]));
  const furniture = Array.isArray(data.furniture) ? (data.furniture as DocData[]) : [];
  return {
    exists: true,
    name: str(data.name),
    rooms,
    furniture: furniture.filter((f) => !isDeleted(f)).map((raw) => {
      const item = toFurniture(raw);
      return furnitureSearchEntry(item, names.get(item.roomId ?? '') ?? null);
    }),
  };
}

export type PlanEdit<T> = (plan: RawPlan | null) => { plan: RawPlan; result: T };

type FurnitureFields = Pick<ToolInput<'home_upsert_furniture'>, 'dimensions' | 'rotationDegrees' | 'w' | 'd' | 'h' | 'rotation'>;

/** Traduz aliases públicos para os campos que o Firestore usa. */
function furniturePatch({ dimensions, rotationDegrees, w, d, h, rotation }: FurnitureFields) {
  return {
    w: dimensions?.width ?? w,
    d: dimensions?.depth ?? d,
    h: dimensions?.height ?? h,
    rotation: rotationDegrees ?? rotation,
  };
}

type MaterialOverrides = NonNullable<ToolInput<'home_upsert_furniture'>['materialOverrides']>;
function materialOverridesMap(overrides: MaterialOverrides) {
  return Array.isArray(overrides)
    ? Object.fromEntries(overrides.map(({ slot, materialId }) => [slot, materialId]))
    : overrides;
}

function updateFurnitureInPlan(input: ToolInput<'home_upsert_furniture'>, id: string): PlanEdit<FurnitureView> {
    return (current) => {
      const { plan, furniture } = findFurniture(current, id);
      const { moveId: _moveId, id: _id, goesInTruck, transport, materialOverrides, dimensions, rotationDegrees, w, d, h, rotation, ...fields } = input;
      const patch = { ...fields, ...furniturePatch({ dimensions, rotationDegrees, w, d, h, rotation }) };
      const { goesInTruck: _legacy, ...previous } = furniture;
      const updated: DocData = { ...previous, ...defined(patch), transport: transport ?? (goesInTruck === undefined ? furnitureTransportOf(furniture) : furnitureTransportOf({ goesInTruck })) };
      if (materialOverrides) updated.materialOverrides = materialOverridesMap(materialOverrides);
      else if (materialOverrides === null || (patch.modelId !== undefined && patch.modelId !== furniture.modelId)) delete updated.materialOverrides;
      for (const field of ['roomId', 'modelId', 'materialId'] as const) {
        if (patch[field] === null) delete updated[field];
      }
      return {
        plan: { ...plan, furniture: plan.furniture.map((f) => (f === furniture ? updated : f)) },
        result: encodeFurniture(toFurniture(updated)),
      };
    };
}

/** Edições puras da planta; o adaptador lê, aplica, valida (validatePlan) e grava na transação. */
export const planEdits = {
  upsertRoom(input: ToolInput<'home_upsert_room'>, roomId: string): PlanEdit<RoomSummary> {
    return (current) => {
      if (input.id) {
        const room = current?.rooms.find((entry) => entry.id === input.id);
        if (!current || !room) throw toolErrors.roomNotFound();
        const { moveId: _moveId, id: _id, ...fields } = input;
        const updated = { ...room, ...defined(fields) };
        return { plan: { ...current, rooms: current.rooms.map((entry) => entry === room ? updated : entry) }, result: roomSummary(updated) };
      }
      const plan: RawPlan = current ?? { version: 1, name: 'Apartamento novo', source: 'manual', rooms: [], furniture: [] };
      const { moveId: _moveId, id: _id, ...fields } = input;
      const room = { id: roomId, ...defined(fields) };
      return { plan: { ...plan, rooms: [...plan.rooms, room] }, result: roomSummary(room) };
    };
  },
  upsertFurniture(input: ToolInput<'home_upsert_furniture'>, furnitureId: string): PlanEdit<FurnitureView> {
    return (current) => {
      if (input.id) return updateFurnitureInPlan(input, input.id)(current);
      if (!current) throw toolErrors.noPlan();
      const room = input.roomId ? current.rooms.find((r) => r.id === input.roomId) : undefined;
      if (input.roomId && !room) throw toolErrors.roomNotFound();
      const { moveId: _moveId, id: _id, goesInTruck, transport, materialOverrides, dimensions, rotationDegrees, w, d, h, rotation, ...fields } = input;
      const patch = furniturePatch({ dimensions, rotationDegrees, w, d, h, rotation });
      if (patch.w === undefined || patch.d === undefined || patch.h === undefined)
        throw invalid('Informe largura, profundidade e altura em metros.');
      const furniture = {
        transport: furnitureTransportOf({ transport, goesInTruck: goesInTruck ?? true }),
        ...(materialOverrides ? { materialOverrides: materialOverridesMap(materialOverrides) } : {}),
        id: furnitureId,
        ...defined(fields),
        kind: input.kind ?? 'furniture',
        ...patch,
        rotation: patch.rotation ?? 0,
        x: input.x ?? (room ? num(room.x) + num(room.width) / 2 : 0),
        z: input.z ?? (room ? num(room.y) + num(room.depth) / 2 : 0),
      };
      return { plan: { ...current, furniture: [...current.furniture, furniture] }, result: encodeFurniture(toFurniture(furniture)) };
    };
  },
  removeFurniture(
    input: ToolInput<'home_remove_furniture'>,
    removal: { deletedAt: string; deletedBy: string },
  ): PlanEdit<{ removed: true; deletedAt: string; furnitureId: string }> {
    return (current) => {
      const { plan, furniture } = findFurniture(current, input.furnitureId);
      const removed = { ...furniture, deleted: true, ...removal };
      return {
        plan: { ...plan, furniture: plan.furniture.map((f) => (f === furniture ? removed : f)) },
        result: { removed: true as const, deletedAt: removal.deletedAt, furnitureId: input.furnitureId },
      };
    };
  },
};

function findFurniture(plan: RawPlan | null, furnitureId: string) {
  const furniture = plan?.furniture.find((f) => f.id === furnitureId && !isDeleted(f));
  if (!plan || !furniture) throw toolErrors.furnitureNotFound();
  return { plan, furniture };
}

// ---- Caminhão (moves/{id}/plans/truck) ----

export function truckView(data: DocData | undefined): TruckPlanView {
  type Config = TruckPlanView['config'];
  const truck = (data?.truck as Config['truck'] | undefined) ?? DEFAULT_TRUCK;
  const preset = (data?.truckPreset as Config['preset'] | undefined) ?? truckPresetOf(truck);
  const defaultBoxCm = (data?.defaultBoxCm as Config['defaultBoxCm'] | undefined) ?? DEFAULT_BOX_CM;
  const load = Array.isArray(data?.placements)
    ? {
        computedAt: str(data.computedAt, str(data.updatedAt)),
        signature: str(data.signature),
        truck: (data.loadTruck as Config['truck'] | undefined) ?? truck,
        placements: data.placements as unknown[],
        unplaced: Array.isArray(data.unplaced) ? (data.unplaced as unknown[]) : [],
      }
    : null;
  return {
    config: { preset, truck, defaultBoxCm },
    load,
    ...(typeof data?.updatedAt === 'string' ? { updatedAt: data.updatedAt } : {}),
    ...(typeof data?.updatedBy === 'string' ? { updatedBy: data.updatedBy } : {}),
  };
}

/** Patch (merge) de truck_update_config; o resultado salvo (placements) é mantido. */
export function truckConfigPatch(data: DocData | undefined, input: ToolInput<'truck_update_config'>, touch: DocData) {
  const { config } = truckView(data);
  const fromPreset = input.preset && input.preset !== 'custom' ? TRUCK_PRESETS[input.preset] : undefined;
  const truck = input.truck ?? fromPreset ?? config.truck;
  const truckPreset = input.preset === 'custom' && !input.truck ? 'custom' : truckPresetOf(truck);
  return { version: 1, truck, truckPreset, defaultBoxCm: input.defaultBoxCm ?? config.defaultBoxCm, ...touch };
}
