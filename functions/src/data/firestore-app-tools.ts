import { randomUUID } from 'node:crypto';
import {
  FieldValue,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import { DEFAULT_BOX_CM, DEFAULT_TRUCK, parseApartmentPlan } from '@nossa-mudanca/planner-core';
import {
  formatBoxCode,
  invalid,
  normalizeName,
  notFound,
  parentBoxProblem,
  parseAudioPath,
  parsePhotoPath,
  photoStoragePath,
  sameName,
  TRUCK_PRESETS,
  truckPresetOf,
  type AppToolsPort,
  conflict,
  type AiReview,
  type BoxForReview,
  type ApartmentPlanView,
  type Audio,
  type AudioContent,
  type AudioWithUrl,
  type Box,
  type BoxDetails,
  type Furniture,
  type Item,
  type Move,
  type MoveLocation,
  type MoveOverview,
  type PendingCounts,
  type PendingKind,
  type PendingMedia,
  PENDING_KINDS,
  type Photo,
  type PhotoLocation,
  type PhotoWithUrl,
  type RoomSummary,
  type ToolContext,
  type ToolInput,
  type TruckPlanView,
} from '@nossa-mudanca/app-tools';

/** Arquivos das fotos (Storage). */
export interface PhotoFiles {
  save(path: string, data: Buffer, contentType: string, uploadedBy: string): Promise<void>;
  read(path: string): Promise<Buffer>;
  remove(path: string): Promise<void>;
}

/** Arquivo de mídia (foto ou áudio) identificado pelo caminho do documento. */
export interface MediaRef {
  path: string;
  moveId: string;
  storagePath: string;
  contentType: string;
}

/** Emite URL temporária para a IA ver uma foto ou baixar um áudio. */
export interface PhotoLinkIssuer {
  issue(ctx: ToolContext, media: MediaRef): Promise<{ url: string; expiresAt: string }>;
}

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

type Data = Record<string, unknown>;
const str = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const num = (value: unknown, fallback = 0) => (typeof value === 'number' ? value : fallback);

/** Somente membros acessam (o Admin SDK ignora as rules: checagem obrigatória aqui). */
export function isMember(data: Data | undefined, uid: string): boolean {
  return Array.isArray(data?.members) && data.members.includes(uid);
}

/** Exclusão lógica (docs/data-model.md): deletedAt presente = removido. */
export const isDeleted = (data: Data | undefined) => typeof data?.deletedAt === 'string';
const alive = (snapshot: DocumentSnapshot) => snapshot.exists && !isDeleted(snapshot.data());

function toLocation(value: unknown): MoveLocation | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const data = value as Data;
  return { address: str(data.address), scheduledAt: str(data.scheduledAt) };
}

function toMove(snapshot: DocumentSnapshot): Move {
  const data = snapshot.data() ?? {};
  const origin = toLocation(data.origin);
  const destination = toLocation(data.destination);
  return {
    id: snapshot.id,
    name: str(data.name),
    ...(typeof data.notes === 'string' ? { notes: data.notes } : {}),
    members: Array.isArray(data.members) ? data.members : [],
    memberProfiles: (data.memberProfiles as Move['memberProfiles']) ?? {},
    createdBy: str(data.createdBy),
    lastBoxSequence: num(data.lastBoxSequence),
    ...(origin ? { origin } : {}),
    ...(destination ? { destination } : {}),
  };
}

function toBox(data: Data): Box {
  const legacyItems = Array.isArray(data.items) ? data.items.length : undefined;
  return {
    code: str(data.code),
    sequence: num(data.sequence),
    name: str(data.name),
    category: str(data.category),
    dimensions: (data.dimensions as Box['dimensions']) ?? null,
    parentBoxCode: typeof data.parentBoxCode === 'string' && data.parentBoxCode ? data.parentBoxCode : null,
    itemCount: legacyItems ?? num(data.itemCount),
    photoCount: num(data.photoCount),
    audioCount: num(data.audioCount),
    aiReview: toAiReview(data.aiReview),
    createdAt: str(data.createdAt),
    updatedAt: str(data.updatedAt),
    ...(typeof data.updatedBy === 'string' ? { updatedBy: data.updatedBy } : {}),
  };
}

function toAiReview(value: unknown): AiReview | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Data;
  if (data.status !== 'pending' && data.status !== 'validated') return null;
  return {
    status: data.status,
    ...(typeof data.validatedAt === 'string' ? { validatedAt: data.validatedAt } : {}),
    ...(data.validatedBy === 'ai' ? { validatedBy: 'ai' as const } : {}),
    ...(typeof data.contentChangedAt === 'string' ? { contentChangedAt: data.contentChangedAt } : {}),
  };
}

/** Sem aiReview gravado e com fotos/áudios, a caixa conta como pendente (docs/data-model.md). */
function effectiveReview(stored: AiReview | null, hasMedia: boolean): AiReview | null {
  return stored ?? (hasMedia ? { status: 'pending' } : null);
}

/** Campos gravados na caixa quando uma foto/áudio entra ou sai. */
const contentChanged = (now: string) => ({ 'aiReview.status': 'pending', 'aiReview.contentChangedAt': now });

function toItem(id: string, data: Data, fallbackDate = ''): Item {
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

function toPhoto(snapshot: DocumentSnapshot): Photo {
  const location = parsePhotoPath(snapshot.ref.path);
  if (!location) throw new Error('Caminho de foto inesperado: ' + snapshot.ref.path);
  const data = snapshot.data() ?? {};
  const description = typeof data.description === 'string' && data.description ? data.description : null;
  return {
    id: snapshot.id,
    path: snapshot.ref.path,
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
    extractedText: typeof data.extractedText === 'string' ? data.extractedText : null,
    ...(data.extractedBy === 'user' || data.extractedBy === 'ai' ? { extractedBy: data.extractedBy } : {}),
    ...(typeof data.extractedAt === 'string' ? { extractedAt: data.extractedAt } : {}),
    uploadedBy: str(data.uploadedBy),
    createdAt: str(data.createdAt),
  };
}

function toAudio(snapshot: DocumentSnapshot): Audio {
  const location = parseAudioPath(snapshot.ref.path);
  if (!location) throw new Error('Caminho de áudio inesperado: ' + snapshot.ref.path);
  const data = snapshot.data() ?? {};
  return {
    id: snapshot.id,
    path: snapshot.ref.path,
    moveId: location.moveId,
    boxCode: location.boxCode,
    storagePath: str(data.storagePath),
    contentType: str(data.contentType),
    durationMs: num(data.durationMs),
    sizeBytes: num(data.sizeBytes),
    transcript: typeof data.transcript === 'string' && data.transcript ? data.transcript : null,
    ...(data.transcribedBy === 'user' || data.transcribedBy === 'ai' ? { transcribedBy: data.transcribedBy } : {}),
    ...(typeof data.transcribedAt === 'string' ? { transcribedAt: data.transcribedAt } : {}),
    uploadedBy: str(data.uploadedBy),
    createdAt: str(data.createdAt),
  };
}

/** Pendências de IA de uma foto: sem descrição, ou texto (OCR) nunca verificado (null). */
function photoMissing(photo: Photo): PendingKind[] {
  const missing: PendingKind[] = [];
  if (!photo.description) missing.push('photo_description');
  if (photo.extractedText === null) missing.push('photo_text');
  return missing;
}

const byCreation = (a: { createdAt: string }, b: { createdAt: string }) => a.createdAt.localeCompare(b.createdAt);

/** Documento `plans/apartment` como gravado (wallFootprints como { points }[]). */
interface RawPlan extends Data {
  rooms: Data[];
  furniture: Data[];
}

function roomSummary(room: Data): RoomSummary {
  return {
    id: str(room.id),
    name: str(room.name),
    kind: str(room.kind),
    x: num(room.x),
    y: num(room.y),
    width: num(room.width),
    depth: num(room.depth),
    ...(typeof room.enabled === 'boolean' ? { enabled: room.enabled } : {}),
    ...(typeof room.publishedArea === 'number' ? { publishedArea: room.publishedArea } : {}),
    hasOutline: Array.isArray(room.outline),
  };
}

/** Móvel sem os campos de exclusão lógica. */
function toFurniture(raw: Data): Furniture {
  const { deletedAt: _deletedAt, deletedBy: _deletedBy, ...furniture } = raw;
  return furniture as unknown as Furniture;
}

/** Valida o plano como o app o lê (sem móveis removidos), para não gravar algo que o app rejeite. */
function validatePlan(raw: RawPlan): void {
  const result = parseApartmentPlan({
    ...raw,
    rooms: raw.rooms.map((room) =>
      Array.isArray(room.wallFootprints)
        ? { ...room, wallFootprints: (room.wallFootprints as { points: unknown }[]).map((f) => f.points) }
        : room,
    ),
    furniture: raw.furniture.filter((f) => !isDeleted(f)).map(toFurniture),
  });
  if (!result.ok) throw invalid('Planta inválida: ' + result.errors.join('; '));
}

/** Copia só os campos definidos (o Firestore não aceita undefined). */
function defined<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined)) as Partial<T>;
}

const shortId = (prefix: string) => prefix + '-' + randomUUID().replace(/-/g, '').slice(0, 12);

function truckView(data: Data | undefined): TruckPlanView {
  const truck = (data?.truck as TruckPlanView['config']['truck']) ?? DEFAULT_TRUCK;
  const preset = (data?.truckPreset as TruckPlanView['config']['preset']) ?? truckPresetOf(truck);
  const defaultBoxCm = (data?.defaultBoxCm as TruckPlanView['config']['defaultBoxCm']) ?? DEFAULT_BOX_CM;
  const load = Array.isArray(data?.placements)
    ? {
        computedAt: str(data.computedAt, str(data.updatedAt)),
        signature: str(data.signature),
        truck: (data.loadTruck as TruckPlanView['config']['truck']) ?? truck,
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

/** Implementação da porta das ferramentas com o Firebase Admin SDK. */
export class FirestoreAppTools implements AppToolsPort {
  constructor(
    private readonly db: Firestore,
    private readonly files: PhotoFiles,
    private readonly links: PhotoLinkIssuer,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  private moveRef(moveId: string) {
    return this.db.collection('moves').doc(moveId);
  }

  private boxRef(moveId: string, boxCode: string) {
    return this.moveRef(moveId).collection('boxes').doc(boxCode);
  }

  private touch(ctx: ToolContext) {
    return { updatedAt: this.now(), updatedBy: ctx.uid };
  }

  private removal(ctx: ToolContext) {
    const deletedAt = this.now();
    return { deletedAt, deletedBy: ctx.uid, updatedAt: deletedAt, updatedBy: ctx.uid };
  }

  /** Mudança inexistente e sem acesso dão o mesmo erro (não revela IDs). */
  async requireMember(ctx: ToolContext, moveId: string): Promise<DocumentSnapshot> {
    const snapshot = await this.moveRef(moveId).get();
    if (!snapshot.exists || !isMember(snapshot.data(), ctx.uid)) throw notFound('Mudança não encontrada.');
    return snapshot;
  }

  private async requireMemberIn(transaction: Transaction, ctx: ToolContext, moveId: string) {
    const snapshot = await transaction.get(this.moveRef(moveId));
    if (!snapshot.exists || !isMember(snapshot.data(), ctx.uid)) throw notFound('Mudança não encontrada.');
    return snapshot;
  }

  private async requireBox(ctx: ToolContext, moveId: string, boxCode: string) {
    await this.requireMember(ctx, moveId);
    const ref = this.boxRef(moveId, boxCode);
    const snapshot = await ref.get();
    if (!alive(snapshot)) throw notFound(`Caixa ${boxCode} não encontrada.`);
    await this.migrateLegacyItems(ctx, ref, snapshot.data() ?? {});
    return ref;
  }

  /** Formato antigo: itens em array no documento da caixa vão para a subcoleção. */
  private async migrateLegacyItems(ctx: ToolContext, ref: DocumentReference, data: Data) {
    if (!Array.isArray(data.items)) return;
    const batch = this.db.batch();
    for (const raw of data.items as Data[]) {
      const id = str(raw.id) || randomUUID();
      batch.set(ref.collection('items').doc(id), {
        name: str(raw.name),
        quantity: num(raw.quantity, 1),
        photoCount: 0,
        createdAt: str(data.createdAt, this.now()),
        updatedAt: str(data.updatedAt, this.now()),
        updatedBy: ctx.uid,
      });
    }
    batch.update(ref, { items: FieldValue.delete(), itemCount: data.items.length });
    await batch.commit();
  }

  // ---- Mudanças (nunca excluídas) ----

  async listMoves(ctx: ToolContext) {
    const snapshot = await this.db.collection('moves').where('members', 'array-contains', ctx.uid).get();
    return { moves: snapshot.docs.map(toMove) };
  }

  async createMove(ctx: ToolContext, input: ToolInput<'create_move'>): Promise<Move> {
    const ref = this.db.collection('moves').doc();
    const location = (value?: { address?: string; scheduledAt?: string }) => ({
      address: value?.address ?? '',
      scheduledAt: value?.scheduledAt ?? '',
    });
    const profile = { name: ctx.name || 'Membro', ...(ctx.photoURL ? { photoURL: ctx.photoURL } : {}) };
    await ref.create({
      name: normalizeName(input.name),
      origin: location(input.origin),
      destination: location(input.destination),
      ...(input.notes ? { notes: input.notes } : {}),
      members: [ctx.uid],
      memberProfiles: { [ctx.uid]: profile },
      createdBy: ctx.uid,
      createdAt: FieldValue.serverTimestamp(),
      lastBoxSequence: 0,
    });
    return toMove(await ref.get());
  }

  async updateMove(ctx: ToolContext, input: ToolInput<'update_move'>): Promise<Move> {
    const snapshot = await this.requireMember(ctx, input.moveId);
    const data = snapshot.data() ?? {};
    const merge = (current: unknown, patch?: { address?: string; scheduledAt?: string }) => ({
      ...{ address: '', scheduledAt: '' },
      ...toLocation(current),
      ...defined(patch ?? {}),
    });
    // members, memberProfiles e createdBy nunca são alterados por aqui.
    const patch: Data = { ...this.touch(ctx) };
    if (input.name !== undefined) patch.name = normalizeName(input.name);
    if (input.origin) patch.origin = merge(data.origin, input.origin);
    if (input.destination) patch.destination = merge(data.destination, input.destination);
    if (input.notes !== undefined) patch.notes = input.notes;
    await snapshot.ref.update(patch);
    return toMove(await snapshot.ref.get());
  }

  // ---- Caixas ----

  async listBoxes(ctx: ToolContext, input: ToolInput<'list_boxes'>) {
    await this.requireMember(ctx, input.moveId);
    const snapshot = await this.moveRef(input.moveId).collection('boxes').get();
    const boxes = snapshot.docs
      .filter((doc) => !isDeleted(doc.data()))
      .map((doc) => toBox(doc.data()))
      .sort((a, b) => a.sequence - b.sequence);
    return { boxes };
  }

  private async photosOf(owner: DocumentReference): Promise<Photo[]> {
    const snapshot = await owner.collection('photos').get();
    return snapshot.docs.filter((doc) => !isDeleted(doc.data())).map(toPhoto).sort(byCreation);
  }

  private async itemsOf(box: DocumentReference) {
    const snapshot = await box.collection('items').get();
    return snapshot.docs.filter((doc) => !isDeleted(doc.data()));
  }

  async getBox(ctx: ToolContext, input: ToolInput<'get_box'>): Promise<BoxDetails> {
    const ref = await this.requireBox(ctx, input.moveId, input.boxCode);
    const [box, items, photos, children] = await Promise.all([
      ref.get(),
      this.itemsOf(ref),
      this.photosOf(ref),
      this.moveRef(input.moveId).collection('boxes').where('parentBoxCode', '==', input.boxCode).get(),
    ]);
    const detailed = await Promise.all(
      items.map(async (doc) => ({ ...toItem(doc.id, doc.data()), photos: await this.photosOf(doc.ref) })),
    );
    const childBoxes = children.docs
      .filter((doc) => !isDeleted(doc.data()))
      .map((doc) => toBox(doc.data()))
      .sort((a, b) => a.sequence - b.sequence)
      .map(({ code, name }) => ({ code, name }));
    return { ...toBox(box.data() ?? {}), items: detailed.sort(byCreation), photos, childBoxes };
  }

  createBox(ctx: ToolContext, input: ToolInput<'create_box'>): Promise<Box> {
    const move = this.moveRef(input.moveId);
    return this.db.runTransaction(async (transaction) => {
      const snapshot = await this.requireMemberIn(transaction, ctx, input.moveId);
      let sequence = num(snapshot.data()?.lastBoxSequence) + 1;
      // Contador defasado (dados antigos) ou caixas removidas: pula códigos já usados.
      while ((await transaction.get(this.boxRef(input.moveId, formatBoxCode(sequence)))).exists) sequence += 1;
      const now = this.now();
      const box: Box = {
        code: formatBoxCode(sequence),
        sequence,
        name: normalizeName(input.name ?? ''),
        category: normalizeName(input.category ?? ''),
        dimensions: input.dimensions ?? null,
        parentBoxCode: null,
        itemCount: 0,
        photoCount: 0,
        audioCount: 0,
        aiReview: null,
        createdAt: now,
        updatedAt: now,
        updatedBy: ctx.uid,
      };
      transaction.update(move, { lastBoxSequence: sequence });
      // aiReview só é gravado quando entra mídia (ou a IA valida).
      const { aiReview: _aiReview, ...document } = box;
      transaction.create(this.boxRef(input.moveId, box.code), document);
      return box;
    });
  }

  async updateBox(ctx: ToolContext, input: ToolInput<'update_box'>): Promise<Box> {
    const ref = await this.requireBox(ctx, input.moveId, input.boxCode);
    const patch: Data = this.touch(ctx);
    if (input.name !== undefined) patch.name = normalizeName(input.name);
    if (input.category !== undefined) patch.category = normalizeName(input.category);
    if (input.dimensions !== undefined) patch.dimensions = input.dimensions;
    if (input.parentBoxCode === undefined) {
      await ref.update(patch);
      return toBox((await ref.get()).data() ?? {});
    }
    const parentBoxCode = input.parentBoxCode;
    return this.db.runTransaction(async (transaction) => {
      // Todas as caixas (inclusive removidas) para validar a mãe e detectar ciclos.
      const all = await transaction.get(this.moveRef(input.moveId).collection('boxes'));
      const parents = new Map(all.docs.map((doc) => [doc.id, toBox(doc.data()).parentBoxCode]));
      if (parentBoxCode !== null) {
        const parent = all.docs.find((doc) => doc.id === parentBoxCode);
        if (!parent || isDeleted(parent.data())) throw notFound(`Caixa mãe ${parentBoxCode} não encontrada.`);
        const problem = parentBoxProblem(input.boxCode, parentBoxCode, (code) => parents.get(code));
        if (problem === 'self') throw invalid('Uma caixa não pode estar dentro dela mesma.');
        if (problem === 'cycle') throw invalid(`${parentBoxCode} já está dentro de ${input.boxCode}; isso criaria um ciclo.`);
      }
      const current = all.docs.find((doc) => doc.id === input.boxCode)?.data() ?? {};
      const next = { ...current, ...patch, parentBoxCode };
      transaction.update(ref, { ...patch, parentBoxCode });
      return toBox(next);
    });
  }

  async removeBox(ctx: ToolContext, input: ToolInput<'remove_box'>) {
    const ref = await this.requireBox(ctx, input.moveId, input.boxCode);
    const removal = this.removal(ctx);
    await ref.update(removal);
    return { removed: true as const, deletedAt: removal.deletedAt, boxCode: input.boxCode };
  }

  // ---- Itens ----

  async addItem(ctx: ToolContext, input: ToolInput<'add_item'>): Promise<Item> {
    const box = await this.requireBox(ctx, input.moveId, input.boxCode);
    const name = normalizeName(input.name);
    return this.db.runTransaction(async (transaction) => {
      const items = await transaction.get(box.collection('items'));
      const existing = items.docs.find((doc) => !isDeleted(doc.data()) && sameName(str(doc.data().name), name));
      const touch = this.touch(ctx);
      if (existing) {
        const current = toItem(existing.id, existing.data());
        const patch = {
          quantity: current.quantity + input.quantity,
          ...(input.description ? { description: input.description } : {}),
          ...touch,
        };
        transaction.update(existing.ref, patch);
        transaction.update(box, touch);
        return { ...current, ...patch };
      }
      const ref = box.collection('items').doc();
      const item: Item = {
        id: ref.id,
        name,
        quantity: input.quantity,
        description: input.description ?? '',
        photoCount: 0,
        createdAt: touch.updatedAt,
        ...touch,
      };
      const { id: _id, ...document } = item;
      transaction.create(ref, document);
      transaction.update(box, { ...touch, itemCount: FieldValue.increment(1) });
      return item;
    });
  }

  private async requireItem(ctx: ToolContext, input: { moveId: string; boxCode: string; itemId: string }) {
    const box = await this.requireBox(ctx, input.moveId, input.boxCode);
    const ref = box.collection('items').doc(input.itemId);
    const snapshot = await ref.get();
    if (!alive(snapshot)) throw notFound('Item não encontrado.');
    return { box, ref, snapshot };
  }

  async updateItem(ctx: ToolContext, input: ToolInput<'update_item'>): Promise<Item> {
    const { box, ref } = await this.requireItem(ctx, input);
    const touch = this.touch(ctx);
    const patch: Data = { ...touch };
    if (input.name !== undefined) patch.name = normalizeName(input.name);
    if (input.quantity !== undefined) patch.quantity = input.quantity;
    if (input.description !== undefined) patch.description = input.description;
    const batch = this.db.batch();
    batch.update(ref, patch);
    batch.update(box, touch);
    await batch.commit();
    return toItem(ref.id, (await ref.get()).data() ?? {});
  }

  async removeItem(ctx: ToolContext, input: ToolInput<'remove_item'>) {
    const { box, ref } = await this.requireItem(ctx, input);
    const removal = this.removal(ctx);
    const batch = this.db.batch();
    batch.update(ref, removal);
    batch.update(box, { itemCount: FieldValue.increment(-1), ...this.touch(ctx) });
    await batch.commit();
    return { removed: true as const, deletedAt: removal.deletedAt, itemId: input.itemId };
  }

  // ---- Fotos ----

  async listPhotos(ctx: ToolContext, input: ToolInput<'list_photos'>) {
    await this.requireMember(ctx, input.moveId);
    const boxes: DocumentReference[] = input.boxCode
      ? [await this.requireBox(ctx, input.moveId, input.boxCode)]
      : (await this.moveRef(input.moveId).collection('boxes').get()).docs
          .filter((doc) => !isDeleted(doc.data()))
          .map((doc) => doc.ref);
    const owners: DocumentReference[] = [];
    for (const box of boxes) {
      if (input.itemId && input.boxCode) {
        owners.push((await this.requireItem(ctx, { moveId: input.moveId, boxCode: input.boxCode, itemId: input.itemId })).ref);
        continue;
      }
      owners.push(box, ...(await this.itemsOf(box)).map((doc) => doc.ref));
    }
    const all = (await Promise.all(owners.map((owner) => this.photosOf(owner)))).flat();
    const photos = input.onlyWithoutDescription ? all.filter((photo) => !photo.description) : all;
    const withUrls: PhotoWithUrl[] = await Promise.all(
      photos.map(async (photo) => {
        const link = await this.links.issue(ctx, photo);
        return { ...photo, url: link.url, urlExpiresAt: link.expiresAt };
      }),
    );
    return { photos: withUrls };
  }

  private async requirePhoto(ctx: ToolContext, path: string) {
    const location = parsePhotoPath(path);
    if (!location) throw invalid('Caminho de foto inválido.');
    const box = location.itemId
      ? (await this.requireItem(ctx, { ...location, itemId: location.itemId })).box
      : await this.requireBox(ctx, location.moveId, location.boxCode);
    const ref = this.db.doc(path);
    const snapshot = await ref.get();
    if (!alive(snapshot)) throw notFound('Foto não encontrada.');
    return { ref, snapshot, box, owner: ref.parent.parent as DocumentReference };
  }

  async getPhotoImage(ctx: ToolContext, input: ToolInput<'get_photo_image'>) {
    const { snapshot } = await this.requirePhoto(ctx, input.path);
    const photo = toPhoto(snapshot);
    const data = await this.files.read(photo.storagePath);
    return { photo, base64: data.toString('base64'), mimeType: photo.contentType };
  }

  async setPhotoDescription(ctx: ToolContext, input: ToolInput<'set_photo_description'>) {
    const { ref } = await this.requirePhoto(ctx, input.path);
    await ref.update({ description: input.description, describedBy: 'ai', describedAt: this.now() });
    return toPhoto(await ref.get());
  }

  async setPhotoExtractedText(ctx: ToolContext, input: ToolInput<'set_photo_extracted_text'>) {
    const { ref } = await this.requirePhoto(ctx, input.path);
    await ref.update({ extractedText: input.text, extractedBy: 'ai', extractedAt: this.now() });
    return toPhoto(await ref.get());
  }

  async removePhoto(ctx: ToolContext, input: ToolInput<'remove_photo'>) {
    const { ref, box, owner } = await this.requirePhoto(ctx, input.path);
    const removal = this.removal(ctx);
    const batch = this.db.batch();
    batch.update(ref, { deletedAt: removal.deletedAt, deletedBy: removal.deletedBy });
    batch.update(owner, { photoCount: FieldValue.increment(-1), ...this.touch(ctx) });
    batch.update(box, { ...this.touch(ctx), ...contentChanged(removal.deletedAt) });
    await batch.commit();
    return { removed: true as const, deletedAt: removal.deletedAt, path: input.path };
  }

  async uploadPhoto(ctx: ToolContext, input: ToolInput<'upload_photo'>): Promise<Photo> {
    const box = await this.requireBox(ctx, input.moveId, input.boxCode);
    let owner: DocumentReference = box;
    if (input.itemId) owner = (await this.requireItem(ctx, { ...input, itemId: input.itemId })).ref;
    const data = Buffer.from(input.base64, 'base64');
    if (data.length === 0) throw invalid('Imagem vazia ou base64 inválido.');
    if (data.length > MAX_PHOTO_BYTES) throw invalid('Imagem maior que 10 MB.');
    const ref = owner.collection('photos').doc();
    const location: PhotoLocation = {
      moveId: input.moveId,
      boxCode: input.boxCode,
      ...(input.itemId ? { itemId: input.itemId } : {}),
      photoId: ref.id,
    };
    const storagePath = photoStoragePath(location, input.contentType);
    await this.files.save(storagePath, data, input.contentType, ctx.uid);
    const now = this.now();
    const document: Data = {
      storagePath,
      contentType: input.contentType,
      sizeBytes: data.length,
      description: input.description || null,
      ...(input.description ? { describedBy: 'ai', describedAt: now } : {}),
      uploadedBy: ctx.uid,
      createdAt: now,
    };
    try {
      const batch = this.db.batch();
      batch.create(ref, document);
      batch.update(owner, { photoCount: FieldValue.increment(1), updatedAt: now, updatedBy: ctx.uid });
      batch.update(box, { updatedAt: now, updatedBy: ctx.uid, ...contentChanged(now) });
      await batch.commit();
    } catch (error) {
      await this.files.remove(storagePath).catch(() => undefined);
      throw error;
    }
    return toPhoto(await ref.get());
  }

  // ---- Áudios da caixa ----

  private async audiosOf(box: DocumentReference): Promise<Audio[]> {
    const snapshot = await box.collection('audios').get();
    return snapshot.docs.filter((doc) => !isDeleted(doc.data())).map(toAudio).sort(byCreation);
  }

  private async withUrl(ctx: ToolContext, audio: Audio): Promise<AudioWithUrl> {
    const link = await this.links.issue(ctx, audio);
    return { ...audio, url: link.url, urlExpiresAt: link.expiresAt };
  }

  async listAudios(ctx: ToolContext, input: ToolInput<'list_audios'>) {
    await this.requireMember(ctx, input.moveId);
    const boxes = input.boxCode
      ? [await this.requireBox(ctx, input.moveId, input.boxCode)]
      : (await this.moveRef(input.moveId).collection('boxes').get()).docs
          .filter((doc) => !isDeleted(doc.data()))
          .map((doc) => doc.ref);
    const all = (await Promise.all(boxes.map((box) => this.audiosOf(box)))).flat();
    const audios = input.onlyWithoutTranscript ? all.filter((audio) => !audio.transcript) : all;
    return { audios: await Promise.all(audios.map((audio) => this.withUrl(ctx, audio))) };
  }

  private async requireAudio(ctx: ToolContext, path: string) {
    const location = parseAudioPath(path);
    if (!location) throw invalid('Caminho de áudio inválido.');
    const box = await this.requireBox(ctx, location.moveId, location.boxCode);
    const ref = this.db.doc(path);
    const snapshot = await ref.get();
    if (!alive(snapshot)) throw notFound('Áudio não encontrado.');
    return { ref, snapshot, box };
  }

  async getAudio(ctx: ToolContext, input: ToolInput<'get_audio'>): Promise<AudioContent> {
    const { snapshot } = await this.requireAudio(ctx, input.path);
    const audio = await this.withUrl(ctx, toAudio(snapshot));
    if (!input.includeContent) return audio;
    return { ...audio, base64: (await this.files.read(audio.storagePath)).toString('base64') };
  }

  async setAudioTranscript(ctx: ToolContext, input: ToolInput<'set_audio_transcript'>) {
    const { ref } = await this.requireAudio(ctx, input.path);
    await ref.update({ transcript: input.transcript, transcribedBy: 'ai', transcribedAt: this.now() });
    return toAudio(await ref.get());
  }

  async removeAudio(ctx: ToolContext, input: ToolInput<'remove_audio'>) {
    const { ref, box } = await this.requireAudio(ctx, input.path);
    const removal = this.removal(ctx);
    const batch = this.db.batch();
    batch.update(ref, { deletedAt: removal.deletedAt, deletedBy: removal.deletedBy });
    batch.update(box, { audioCount: FieldValue.increment(-1), ...this.touch(ctx), ...contentChanged(removal.deletedAt) });
    await batch.commit();
    return { removed: true as const, deletedAt: removal.deletedAt, path: input.path };
  }

  // ---- Visão geral e pendências de IA ----

  /** Tudo o que está vivo na mudança: caixas, itens, fotos (caixa e item) e áudios. */
  private async scanMove(moveId: string) {
    const boxes = (await this.moveRef(moveId).collection('boxes').get()).docs.filter((doc) => !isDeleted(doc.data()));
    const scanned = await Promise.all(
      boxes.map(async (doc) => {
        const [items, photos, audios] = await Promise.all([this.itemsOf(doc.ref), this.photosOf(doc.ref), this.audiosOf(doc.ref)]);
        const withPhotos = await Promise.all(
          items.map(async (item) => ({ item: toItem(item.id, item.data()), photos: await this.photosOf(item.ref) })),
        );
        return { box: toBox(doc.data()), items: withPhotos.sort((a, b) => byCreation(a.item, b.item)), photos, audios };
      }),
    );
    return scanned.sort((a, b) => a.box.sequence - b.box.sequence);
  }

  async listPendingMedia(ctx: ToolContext, input: ToolInput<'list_pending_media'>) {
    await this.requireMember(ctx, input.moveId);
    const kinds = new Set<PendingKind>(input.kinds ?? PENDING_KINDS);
    const found: Omit<PendingMedia, 'url' | 'urlExpiresAt'>[] = [];
    const media: (Photo | Audio)[] = [];
    for (const { box, items, photos, audios } of await this.scanMove(input.moveId)) {
      const boxInfo = { boxCode: box.code, boxName: box.name };
      const addPhoto = (photo: Photo, item?: Item) => {
        const missing = photoMissing(photo).filter((kind) => kinds.has(kind));
        if (!missing.length) return;
        media.push(photo);
        found.push({ kind: 'photo', path: photo.path, ...boxInfo, ...(item ? { itemId: item.id, itemName: item.name } : {}), missing, contentType: photo.contentType, createdAt: photo.createdAt });
      };
      photos.forEach((photo) => addPhoto(photo));
      items.forEach(({ item, photos: itemPhotos }) => itemPhotos.forEach((photo) => addPhoto(photo, item)));
      if (kinds.has('audio_transcript'))
        for (const audio of audios.filter((a) => !a.transcript)) {
          media.push(audio);
          found.push({ kind: 'audio', path: audio.path, ...boxInfo, missing: ['audio_transcript'], contentType: audio.contentType, createdAt: audio.createdAt });
        }
    }
    const pending = await Promise.all(
      found.map(async (entry, index) => {
        const link = await this.links.issue(ctx, media[index]);
        return { ...entry, url: link.url, urlExpiresAt: link.expiresAt };
      }),
    );
    return { pending };
  }

  async getMoveOverview(ctx: ToolContext, input: ToolInput<'get_move_overview'>): Promise<MoveOverview> {
    const move = toMove(await this.requireMember(ctx, input.moveId));
    const [scan, apartment, truck] = await Promise.all([
      this.scanMove(input.moveId),
      this.apartmentRef(input.moveId).get(),
      this.truckRef(input.moveId).get(),
    ]);
    const zero = (): PendingCounts => ({ photo_description: 0, photo_text: 0, audio_transcript: 0 });
    const totals = { boxes: scan.length, items: 0, photos: 0, audios: 0, pending: zero(), boxesNeedingReview: 0 };
    const boxes = scan.map(({ box, items, photos, audios }) => {
      const pending = zero();
      const allPhotos = [...photos, ...items.flatMap((entry) => entry.photos)];
      allPhotos.forEach((photo) => photoMissing(photo).forEach((kind) => (pending[kind] += 1)));
      pending.audio_transcript = audios.filter((audio) => !audio.transcript).length;
      totals.items += items.length;
      totals.photos += allPhotos.length;
      totals.audios += audios.length;
      for (const kind of PENDING_KINDS) totals.pending[kind] += pending[kind];
      const aiReview = effectiveReview(box.aiReview, allPhotos.length + audios.length > 0);
      if (aiReview?.status === 'pending') totals.boxesNeedingReview += 1;
      return {
        code: box.code,
        aiReview,
        name: box.name,
        category: box.category,
        dimensions: box.dimensions,
        parentBoxCode: box.parentBoxCode,
        items: items.map(({ item }) => ({ id: item.id, name: item.name, quantity: item.quantity, description: item.description })),
        photos: allPhotos.length,
        audios: audios.length,
        pending,
      };
    });
    const plan = apartment.data();
    const furniture = (Array.isArray(plan?.furniture) ? (plan.furniture as Data[]) : []).filter((f) => !isDeleted(f));
    const truckPlan = truckView(truck.data());
    return {
      move,
      totals,
      boxes,
      apartment: {
        exists: apartment.exists,
        rooms: Array.isArray(plan?.rooms) ? plan.rooms.length : 0,
        furniture: furniture.length,
        furnitureInTruck: furniture.filter((f) => f.goesInTruck === true).length,
      },
      truck: {
        preset: truckPlan.config.preset,
        hasLoad: truckPlan.load !== null,
        ...(truckPlan.load ? { loadComputedAt: truckPlan.load.computedAt } : {}),
      },
    };
  }

  async listBoxesNeedingReview(ctx: ToolContext, input: ToolInput<'list_boxes_needing_review'>) {
    await this.requireMember(ctx, input.moveId);
    const boxes: BoxForReview[] = [];
    for (const { box, items, photos, audios } of await this.scanMove(input.moveId)) {
      const itemPhotos = items.flatMap(({ item, photos: list }) => list.map((photo) => ({ photo, item })));
      const aiReview = effectiveReview(box.aiReview, photos.length + itemPhotos.length + audios.length > 0);
      if (aiReview?.status !== 'pending') continue;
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
        items: items.map(({ item }) => ({ id: item.id, name: item.name, quantity: item.quantity, description: item.description })),
        audios: audios.map((audio) => ({ path: audio.path, transcript: audio.transcript, createdAt: audio.createdAt })),
        photos: [...photos.map((photo) => photoView(photo)), ...itemPhotos.map(({ photo, item }) => photoView(photo, item))],
      });
    }
    return { boxes };
  }

  markBoxAiValidated(ctx: ToolContext, input: ToolInput<'mark_box_ai_validated'>) {
    const ref = this.boxRef(input.moveId, input.boxCode);
    return this.db.runTransaction(async (transaction) => {
      await this.requireMemberIn(transaction, ctx, input.moveId);
      const snapshot = await transaction.get(ref);
      if (!alive(snapshot)) throw notFound(`Caixa ${input.boxCode} não encontrada.`);
      const current = toAiReview(snapshot.data()?.aiReview);
      const changedAt = current?.contentChangedAt;
      // Mídia nova depois da leitura da IA: recusa para não validar o que ela não viu.
      if (input.expectedContentChangedAt !== undefined && changedAt && changedAt > input.expectedContentChangedAt)
        throw conflict('A caixa recebeu mídia nova depois da sua leitura; revise de novo.');
      const now = this.now();
      const aiReview: AiReview = {
        status: 'validated',
        validatedAt: now,
        validatedBy: 'ai',
        ...(changedAt ? { contentChangedAt: changedAt } : {}),
      };
      transaction.update(ref, { aiReview });
      return { boxCode: input.boxCode, aiReview };
    });
  }

  // ---- Planta do apartamento (moves/{id}/plans/apartment) ----

  private apartmentRef(moveId: string) {
    return this.moveRef(moveId).collection('plans').doc('apartment');
  }

  async getApartmentPlan(ctx: ToolContext, input: ToolInput<'get_apartment_plan'>): Promise<ApartmentPlanView> {
    await this.requireMember(ctx, input.moveId);
    const snapshot = await this.apartmentRef(input.moveId).get();
    if (!snapshot.exists) return { exists: false, name: '', rooms: [], furniture: [] };
    const data = snapshot.data() ?? {};
    const rooms = Array.isArray(data.rooms) ? (data.rooms as Data[]) : [];
    const furniture = Array.isArray(data.furniture) ? (data.furniture as Data[]) : [];
    return {
      exists: true,
      name: str(data.name),
      ...(typeof data.source === 'string' ? { source: data.source } : {}),
      ...(typeof data.updatedAt === 'string' ? { updatedAt: data.updatedAt } : {}),
      ...(typeof data.updatedBy === 'string' ? { updatedBy: data.updatedBy } : {}),
      rooms: rooms.map(roomSummary),
      furniture: furniture.filter((f) => !isDeleted(f)).map(toFurniture),
    };
  }

  /** Lê, altera e regrava o plano numa transação, validando como o app valida. */
  private editPlan<T>(ctx: ToolContext, moveId: string, edit: (plan: RawPlan | null) => { plan: RawPlan; result: T }) {
    const ref = this.apartmentRef(moveId);
    return this.db.runTransaction(async (transaction) => {
      await this.requireMemberIn(transaction, ctx, moveId);
      const snapshot = await transaction.get(ref);
      const data = snapshot.data();
      const current: RawPlan | null = data
        ? { ...data, rooms: Array.isArray(data.rooms) ? data.rooms : [], furniture: Array.isArray(data.furniture) ? data.furniture : [] }
        : null;
      const { plan, result } = edit(current);
      validatePlan(plan);
      transaction.set(ref, { ...plan, ...this.touch(ctx) });
      return result;
    });
  }

  addRoom(ctx: ToolContext, input: ToolInput<'add_room'>) {
    return this.editPlan(ctx, input.moveId, (current) => {
      const plan: RawPlan = current ?? { version: 1, name: 'Apartamento novo', source: 'manual', rooms: [], furniture: [] };
      const { moveId: _moveId, ...fields } = input;
      const room = { id: shortId('room'), ...fields };
      return { plan: { ...plan, rooms: [...plan.rooms, room] }, result: roomSummary(room) };
    });
  }

  updateRoom(ctx: ToolContext, input: ToolInput<'update_room'>) {
    return this.editPlan(ctx, input.moveId, (current) => {
      const room = current?.rooms.find((r) => r.id === input.roomId);
      if (!current || !room) throw notFound('Cômodo não encontrado.');
      const { moveId: _moveId, roomId: _roomId, ...patch } = input;
      const updated = { ...room, ...defined(patch) };
      return {
        plan: { ...current, rooms: current.rooms.map((r) => (r === room ? updated : r)) },
        result: roomSummary(updated),
      };
    });
  }

  addFurniture(ctx: ToolContext, input: ToolInput<'add_furniture'>) {
    return this.editPlan(ctx, input.moveId, (current) => {
      if (!current) throw invalid('Ainda não há planta: crie um cômodo com add_room ou importe a planta no app.');
      const room = input.roomId ? current.rooms.find((r) => r.id === input.roomId) : undefined;
      if (input.roomId && !room) throw notFound('Cômodo não encontrado.');
      const { moveId: _moveId, ...fields } = input;
      const furniture = {
        id: shortId('f'),
        ...defined(fields),
        x: input.x ?? (room ? num(room.x) + num(room.width) / 2 : 0),
        z: input.z ?? (room ? num(room.y) + num(room.depth) / 2 : 0),
      };
      return {
        plan: { ...current, furniture: [...current.furniture, furniture] },
        result: toFurniture(furniture),
      };
    });
  }

  private findFurniture(plan: RawPlan | null, furnitureId: string) {
    const furniture = plan?.furniture.find((f) => f.id === furnitureId && !isDeleted(f));
    if (!plan || !furniture) throw notFound('Móvel não encontrado.');
    return { plan, furniture };
  }

  updateFurniture(ctx: ToolContext, input: ToolInput<'update_furniture'>) {
    return this.editPlan(ctx, input.moveId, (current) => {
      const { plan, furniture } = this.findFurniture(current, input.furnitureId);
      const { moveId: _moveId, furnitureId: _id, roomId, ...patch } = input;
      const updated: Data = { ...furniture, ...defined(patch) };
      if (roomId === null) delete updated.roomId;
      else if (roomId !== undefined) updated.roomId = roomId;
      return {
        plan: { ...plan, furniture: plan.furniture.map((f) => (f === furniture ? updated : f)) },
        result: toFurniture(updated),
      };
    });
  }

  removeFurniture(ctx: ToolContext, input: ToolInput<'remove_furniture'>) {
    return this.editPlan(ctx, input.moveId, (current) => {
      const { plan, furniture } = this.findFurniture(current, input.furnitureId);
      const { deletedAt, deletedBy } = this.removal(ctx);
      const removed = { ...furniture, deletedAt, deletedBy };
      return {
        plan: { ...plan, furniture: plan.furniture.map((f) => (f === furniture ? removed : f)) },
        result: { removed: true as const, deletedAt, furnitureId: input.furnitureId },
      };
    });
  }

  // ---- Caminhão (moves/{id}/plans/truck) ----

  private truckRef(moveId: string) {
    return this.moveRef(moveId).collection('plans').doc('truck');
  }

  async getTruckPlan(ctx: ToolContext, input: ToolInput<'get_truck_plan'>) {
    await this.requireMember(ctx, input.moveId);
    return truckView((await this.truckRef(input.moveId).get()).data());
  }

  updateTruckConfig(ctx: ToolContext, input: ToolInput<'update_truck_config'>) {
    const ref = this.truckRef(input.moveId);
    return this.db.runTransaction(async (transaction) => {
      await this.requireMemberIn(transaction, ctx, input.moveId);
      const data = (await transaction.get(ref)).data();
      const { config } = truckView(data);
      const fromPreset = input.preset && input.preset !== 'custom' ? TRUCK_PRESETS[input.preset] : undefined;
      const truck = input.truck ?? fromPreset ?? config.truck;
      const truckPreset = input.preset === 'custom' && !input.truck ? 'custom' : truckPresetOf(truck);
      const patch = {
        version: 1,
        truck,
        truckPreset,
        defaultBoxCm: input.defaultBoxCm ?? config.defaultBoxCm,
        ...this.touch(ctx),
      };
      // O resultado salvo (placements) é mantido; o app o marca como desatualizado pela assinatura.
      transaction.set(ref, patch, { merge: true });
      return truckView({ ...data, ...patch });
    });
  }
}
