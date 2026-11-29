import { randomUUID } from 'node:crypto';
import {
  FieldValue,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type QueryDocumentSnapshot,
} from 'firebase-admin/firestore';
import {
  formatBoxCode,
  invalid,
  normalizeName,
  notFound,
  parsePhotoPath,
  photoStoragePath,
  sameName,
  type AppToolsPort,
  type Box,
  type BoxDetails,
  type Item,
  type Move,
  type Photo,
  type PhotoLocation,
  type PhotoWithUrl,
  type ToolContext,
  type ToolInput,
} from '@nossa-mudanca/app-tools';

/** Arquivos das fotos (Storage). */
export interface PhotoFiles {
  save(path: string, data: Buffer, contentType: string, uploadedBy: string): Promise<void>;
  read(path: string): Promise<Buffer>;
  remove(path: string): Promise<void>;
}

/** Emite URL temporária para a IA ver uma foto. */
export interface PhotoLinkIssuer {
  issue(ctx: ToolContext, photo: Photo): Promise<{ url: string; expiresAt: string }>;
}

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

type Data = Record<string, unknown>;
const str = (value: unknown, fallback = '') => (typeof value === 'string' ? value : fallback);
const num = (value: unknown, fallback = 0) => (typeof value === 'number' ? value : fallback);

/** Somente membros acessam (o Admin SDK ignora as rules: checagem obrigatória aqui). */
export function isMember(data: Data | undefined, uid: string): boolean {
  return Array.isArray(data?.members) && data.members.includes(uid);
}

function toMove(snapshot: DocumentSnapshot): Move {
  const data = snapshot.data() ?? {};
  return {
    id: snapshot.id,
    name: str(data.name),
    members: Array.isArray(data.members) ? data.members : [],
    memberProfiles: (data.memberProfiles as Move['memberProfiles']) ?? {},
    createdBy: str(data.createdBy),
    lastBoxSequence: num(data.lastBoxSequence),
    ...(data.origin ? { origin: data.origin } : {}),
    ...(data.destination ? { destination: data.destination } : {}),
  };
}

function toBox(data: Data): Box {
  const legacyItems = Array.isArray(data.items) ? data.items.length : undefined;
  return {
    code: str(data.code),
    sequence: num(data.sequence),
    category: str(data.category),
    dimensions: (data.dimensions as Box['dimensions']) ?? null,
    itemCount: legacyItems ?? num(data.itemCount),
    photoCount: num(data.photoCount),
    createdAt: str(data.createdAt),
    updatedAt: str(data.updatedAt),
    ...(typeof data.updatedBy === 'string' ? { updatedBy: data.updatedBy } : {}),
  };
}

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
    uploadedBy: str(data.uploadedBy),
    createdAt: str(data.createdAt),
  };
}

const byCreation = (a: { createdAt: string }, b: { createdAt: string }) => a.createdAt.localeCompare(b.createdAt);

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

  /** Mudança inexistente e sem acesso dão o mesmo erro (não revela IDs). */
  async requireMember(ctx: ToolContext, moveId: string): Promise<DocumentSnapshot> {
    const snapshot = await this.moveRef(moveId).get();
    if (!snapshot.exists || !isMember(snapshot.data(), ctx.uid)) throw notFound('Mudança não encontrada.');
    return snapshot;
  }

  private async requireBox(ctx: ToolContext, moveId: string, boxCode: string) {
    await this.requireMember(ctx, moveId);
    const ref = this.boxRef(moveId, boxCode);
    const snapshot = await ref.get();
    if (!snapshot.exists) throw notFound(`Caixa ${boxCode} não encontrada.`);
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

  async listMoves(ctx: ToolContext) {
    const snapshot = await this.db.collection('moves').where('members', 'array-contains', ctx.uid).get();
    return { moves: snapshot.docs.map(toMove) };
  }

  async listBoxes(ctx: ToolContext, input: ToolInput<'list_boxes'>) {
    await this.requireMember(ctx, input.moveId);
    const snapshot = await this.moveRef(input.moveId).collection('boxes').get();
    const boxes = snapshot.docs.map((doc) => toBox(doc.data())).sort((a, b) => a.sequence - b.sequence);
    return { boxes };
  }

  private async photosOf(owner: DocumentReference): Promise<Photo[]> {
    const snapshot = await owner.collection('photos').get();
    return snapshot.docs.map(toPhoto).sort(byCreation);
  }

  async getBox(ctx: ToolContext, input: ToolInput<'get_box'>): Promise<BoxDetails> {
    const ref = await this.requireBox(ctx, input.moveId, input.boxCode);
    const [box, items, photos] = await Promise.all([
      ref.get(),
      ref.collection('items').get(),
      this.photosOf(ref),
    ]);
    const detailed = await Promise.all(
      items.docs.map(async (doc) => ({ ...toItem(doc.id, doc.data()), photos: await this.photosOf(doc.ref) })),
    );
    return { ...toBox(box.data() ?? {}), items: detailed.sort(byCreation), photos };
  }

  createBox(ctx: ToolContext, input: ToolInput<'create_box'>): Promise<Box> {
    const move = this.moveRef(input.moveId);
    return this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(move);
      if (!snapshot.exists || !isMember(snapshot.data(), ctx.uid)) throw notFound('Mudança não encontrada.');
      let sequence = num(snapshot.data()?.lastBoxSequence) + 1;
      // Contador defasado (dados antigos): pula códigos já usados em vez de sobrescrever.
      while ((await transaction.get(this.boxRef(input.moveId, formatBoxCode(sequence)))).exists) sequence += 1;
      const now = this.now();
      const box: Box = {
        code: formatBoxCode(sequence),
        sequence,
        category: normalizeName(input.category ?? ''),
        dimensions: input.dimensions ?? null,
        itemCount: 0,
        photoCount: 0,
        createdAt: now,
        updatedAt: now,
        updatedBy: ctx.uid,
      };
      transaction.update(move, { lastBoxSequence: sequence });
      transaction.create(this.boxRef(input.moveId, box.code), { ...box });
      return box;
    });
  }

  async updateBox(ctx: ToolContext, input: ToolInput<'update_box'>): Promise<Box> {
    const ref = await this.requireBox(ctx, input.moveId, input.boxCode);
    const patch: Data = { updatedAt: this.now(), updatedBy: ctx.uid };
    if (input.category !== undefined) patch.category = normalizeName(input.category);
    if (input.dimensions !== undefined) patch.dimensions = input.dimensions;
    await ref.update(patch);
    return toBox((await ref.get()).data() ?? {});
  }

  async addItem(ctx: ToolContext, input: ToolInput<'add_item'>): Promise<Item> {
    const box = await this.requireBox(ctx, input.moveId, input.boxCode);
    const name = normalizeName(input.name);
    return this.db.runTransaction(async (transaction) => {
      const items = await transaction.get(box.collection('items'));
      const existing = items.docs.find((doc) => sameName(str(doc.data().name), name));
      const now = this.now();
      const touch = { updatedAt: now, updatedBy: ctx.uid };
      if (existing) {
        const current = toItem(existing.id, existing.data());
        const item: Item = {
          ...current,
          quantity: current.quantity + input.quantity,
          ...(input.description ? { description: input.description } : {}),
          ...touch,
        };
        transaction.update(existing.ref, {
          quantity: item.quantity,
          ...(input.description ? { description: input.description } : {}),
          ...touch,
        });
        transaction.update(box, touch);
        return item;
      }
      const ref = box.collection('items').doc();
      const item: Item = {
        id: ref.id,
        name,
        quantity: input.quantity,
        description: input.description ?? '',
        photoCount: 0,
        createdAt: now,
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
    if (!snapshot.exists) throw notFound('Item não encontrado.');
    return { box, ref, snapshot };
  }

  async updateItem(ctx: ToolContext, input: ToolInput<'update_item'>): Promise<Item> {
    const { box, ref } = await this.requireItem(ctx, input);
    const touch = { updatedAt: this.now(), updatedBy: ctx.uid };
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
    const photos = await ref.collection('photos').get();
    const batch = this.db.batch();
    photos.docs.forEach((doc) => batch.delete(doc.ref));
    batch.delete(ref);
    batch.update(box, { itemCount: FieldValue.increment(-1), updatedAt: this.now(), updatedBy: ctx.uid });
    await batch.commit();
    // Arquivos depois do commit: falha aqui deixa só lixo no Storage, nunca referência quebrada.
    await Promise.allSettled(photos.docs.map((doc) => this.files.remove(str(doc.data().storagePath))));
    return { removed: true as const, itemId: input.itemId };
  }

  async listPhotos(ctx: ToolContext, input: ToolInput<'list_photos'>) {
    await this.requireMember(ctx, input.moveId);
    const boxes: DocumentReference[] = input.boxCode
      ? [this.boxRef(input.moveId, input.boxCode)]
      : (await this.moveRef(input.moveId).collection('boxes').get()).docs.map((doc) => doc.ref);
    const owners: DocumentReference[] = [];
    for (const box of boxes) {
      if (input.itemId) {
        owners.push(box.collection('items').doc(input.itemId));
        continue;
      }
      owners.push(box);
      const items = await box.collection('items').get();
      owners.push(...items.docs.map((doc: QueryDocumentSnapshot) => doc.ref));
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
    await this.requireMember(ctx, location.moveId);
    const ref = this.db.doc(path);
    const snapshot = await ref.get();
    if (!snapshot.exists) throw notFound('Foto não encontrada.');
    return { ref, snapshot };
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
      description: input.description || null,
      ...(input.description ? { describedBy: 'ai', describedAt: now } : {}),
      uploadedBy: ctx.uid,
      createdAt: now,
    };
    try {
      const batch = this.db.batch();
      batch.create(ref, document);
      batch.update(owner, { photoCount: FieldValue.increment(1), updatedAt: now, updatedBy: ctx.uid });
      if (owner !== box) batch.update(box, { updatedAt: now, updatedBy: ctx.uid });
      await batch.commit();
    } catch (error) {
      await this.files.remove(storagePath).catch(() => undefined);
      throw error;
    }
    return toPhoto(await ref.get());
  }
}
