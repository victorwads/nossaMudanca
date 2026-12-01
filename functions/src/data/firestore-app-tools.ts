import { syncStamp } from './sync-stamp.js';
import { BOX_MODEL_ID, modelSlug, moveModelsPath, registeredModel, type MoveModel } from '@nossa-mudanca/planner-core';
import { randomUUID } from 'node:crypto';
import {
  FieldValue,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type Transaction,
} from 'firebase-admin/firestore';
import {
  apartmentPlanView,
  boxDestinationPatch,
  validateBoxDestination,
  boxSequencePatch,
  boxSequencesOf,
  boxTouch,
  boxUpdatePatch,
  changeBoxCode,
  DEFAULT_BOX_PREFIX,
  missingBoxError,
  contributorSeed,
  buildBoxesForReview,
  pendingReviewResult,
  afterReviewCursor,
  REVIEW_PAGE_SIZE,
  buildMoveSummary,
  byCreation,
  bySequence,
  collectPendingMedia,
  contentChanged,
  formatBoxCode,
  isDeleted,
  isMember,
  itemUpdatePatch,
  MAX_PHOTO_BYTES,
  mergedItemPatch,
  moveUpdatePatch,
  newBox,
  newItem,
  newMoveDocument,
  newPhotoDocument,
  mcpMediaSource,
  parentBoxProblem,
  parseAudioPath,
  parsePhotoPath,
  photoStoragePath,
  planEdits,
  readNumber as num,
  readString as str,
  sameName,
  scannedContributors,
  searchFurnitureText,
  searchBoxes,
  type QueryEmbedder,
  normalizeName,
  toAudio as audioFromDocument,
  toBox,
  toItem,
  toMove as moveFromDocument,
  toolErrors,
  toPhoto as photoFromDocument,
  toRawPlan,
  toTouchedBox,
  truckConfigPatch,
  truckView,
  validatedReview,
  validatePlan,
  type AppToolsPort,
  type Audio,
  type AudioContent,
  type AudioWithUrl,
  type Box,
  type BoxDetails,
  type DocData,
  type Item,
  type Move,
  type MoveSummary,
  type PhotoLocation,
  type PhotoWithUrl,
  type PlanEdit,
  type Photo,
  type ScannedBox,
  type ToolContext,
  type ToolInput,
  listMaterials,
  getRegisteredMaterial,
  modelLists,
  modelView,
  AppToolError,
} from '@nossa-mudanca/app-tools';
import { adminBoxCodeStore } from './box-code-store.js';
import { embedServerQuery } from './query-embedding.js';

export { isDeleted, isMember, MAX_PHOTO_BYTES };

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

type Data = DocData;

const alive = (snapshot: DocumentSnapshot) => snapshot.exists && !isDeleted(snapshot.data());
const toMove = (snapshot: DocumentSnapshot): Move => moveFromDocument(snapshot.id, snapshot.data());
const toPhoto = (snapshot: DocumentSnapshot): Photo => photoFromDocument(snapshot.ref.path, snapshot.id, snapshot.data());
const toAudio = (snapshot: DocumentSnapshot): Audio => audioFromDocument(snapshot.ref.path, snapshot.id, snapshot.data());

const shortId = (prefix: string) => prefix + '-' + randomUUID().replace(/-/g, '').slice(0, 12);

/** Implementação da porta das ferramentas com o Firebase Admin SDK (regras em app-tools/documents). */
export class FirestoreAppTools implements AppToolsPort {
  constructor(
    private readonly db: Firestore,
    private readonly files: PhotoFiles,
    private readonly links: PhotoLinkIssuer,
    private readonly now: () => string = () => new Date().toISOString(),
    private readonly embedQuery: QueryEmbedder = embedServerQuery,
  ) {}

  listMaterials = listMaterials;
  getMaterial = getRegisteredMaterial;

  async listModels(ctx: ToolContext, { moveId }: ToolInput<'home_list_models'>) {
    await this.requireMember(ctx, moveId);
    const snapshot = await this.db.collection(moveModelsPath(moveId)).get();
    return modelLists(snapshot.docs.map((model) => registeredModel(model.id, model.data() as MoveModel)));
  }
  async createModel(ctx: ToolContext, { moveId, model }: ToolInput<'home_create_model'>) {
    const slug = modelSlug(model.name);
    if (!slug) throw new AppToolError('invalid_argument', 'Nome de modelo inválido.');
    if (slug === BOX_MODEL_ID) throw new AppToolError('conflict', 'ID reservado para o modelo padrão.');
    const ref = this.db.collection(moveModelsPath(moveId)).doc(slug);
    await this.db.runTransaction(async (tx) => {
      await this.requireMemberIn(tx, ctx, moveId);
      if ((await tx.get(ref)).exists) throw new AppToolError('conflict', 'Já existe um modelo com este nome.');
      tx.create(ref, { ...model, ...this.touch(ctx) });
    });
    return modelView(registeredModel(ref.id, model));
  }
  async updateModel(ctx: ToolContext, { moveId, modelId, model }: ToolInput<'home_update_model'>) {
    const ref = this.db.collection(moveModelsPath(moveId)).doc(modelId);
    await this.db.runTransaction(async (tx) => {
      await this.requireMemberIn(tx, ctx, moveId);
      if (modelId === BOX_MODEL_ID || !(await tx.get(ref)).exists) throw new AppToolError('not_found', 'Modelo não encontrado nesta mudança.');
      tx.set(ref, { ...model, ...this.touch(ctx) });
    });
    return modelView(registeredModel(modelId, model));
  }

  private moveRef(moveId: string) {
    return this.db.collection('moves').doc(moveId);
  }

  private boxRef(moveId: string, boxCode: string) {
    return this.moveRef(moveId).collection('boxes').doc(boxCode);
  }

  private touch(ctx: ToolContext) {
    return { updatedAt: this.now(), updatedBy: ctx.uid, ...syncStamp() };
  }

  /** Caixas antigas lidas em requireBox: contribuidores derivados a gravar na primeira escrita. */
  private readonly contributorSeeds = new Map<string, string[]>();

  /** Escrita de usuário na caixa ou no conteúdo: updatedAt/updatedBy + uid em contributors. */
  private boxTouch(ctx: ToolContext, box: DocumentReference, touch: { updatedAt: string; updatedBy: string } = this.touch(ctx)) {
    const seed = this.contributorSeeds.get(box.path) ?? [];
    this.contributorSeeds.delete(box.path);
    return { ...boxTouch(touch, (...uids) => FieldValue.arrayUnion(...uids), seed), ...syncStamp() };
  }

  private removal(ctx: ToolContext) {
    const deletedAt = this.now();
    return { deleted: true, deletedAt, deletedBy: ctx.uid, updatedAt: deletedAt, updatedBy: ctx.uid, ...syncStamp() };
  }

  /** Mudança inexistente e sem acesso dão o mesmo erro (não revela IDs). */
  async requireMember(ctx: ToolContext, moveId: string): Promise<DocumentSnapshot> {
    const snapshot = await this.moveRef(moveId).get();
    if (!snapshot.exists || !isMember(snapshot.data(), ctx.uid)) throw toolErrors.moveNotFound();
    return snapshot;
  }

  private async requireMemberIn(transaction: Transaction, ctx: ToolContext, moveId: string) {
    const snapshot = await transaction.get(this.moveRef(moveId));
    if (!snapshot.exists || !isMember(snapshot.data(), ctx.uid)) throw toolErrors.moveNotFound();
    return snapshot;
  }

  private async requireBox(ctx: ToolContext, moveId: string, boxCode: string) {
    await this.requireMember(ctx, moveId);
    const ref = this.boxRef(moveId, boxCode);
    const snapshot = await ref.get();
    if (!alive(snapshot)) throw missingBoxError(boxCode, snapshot.data());
    const seed = contributorSeed(snapshot.data());
    if (seed.length) this.contributorSeeds.set(ref.path, seed);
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
        updatedAt: this.now(),
        updatedBy: ctx.uid,
        ...syncStamp(),
      });
    }
    batch.update(ref, { items: FieldValue.delete(), itemCount: data.items.length, ...this.touch(ctx) });
    await batch.commit();
  }

  // ---- Mudanças (nunca excluídas) ----

  async listMoves(ctx: ToolContext) {
    const snapshot = await this.db.collection('moves').where('members', 'array-contains', ctx.uid).get();
    return { moves: snapshot.docs.map(toMove) };
  }

  async createMove(ctx: ToolContext, input: ToolInput<'move_create'>): Promise<Move> {
    const ref = this.db.collection('moves').doc();
    await ref.create({ ...newMoveDocument(ctx, input), ...this.touch(ctx), createdAt: FieldValue.serverTimestamp() });
    return toMove(await ref.get());
  }

  async updateMove(ctx: ToolContext, input: ToolInput<'move_update'>): Promise<Move> {
    const snapshot = await this.requireMember(ctx, input.moveId);
    await snapshot.ref.update(moveUpdatePatch(snapshot.data() ?? {}, input, this.touch(ctx)));
    return toMove(await snapshot.ref.get());
  }

  // ---- Caixas ----

  async listBoxes(ctx: ToolContext, input: ToolInput<'boxes_list_boxes'>) {
    await this.requireMember(ctx, input.moveId);
    const snapshot = await this.moveRef(input.moveId).collection('boxes').get();
    const boxes = snapshot.docs
      .filter((doc) => !isDeleted(doc.data()))
      .map((doc) => toBox(doc.data()))
      .sort(bySequence);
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

  async getBox(ctx: ToolContext, input: ToolInput<'boxes_get_box'>): Promise<BoxDetails> {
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
      .sort(bySequence)
      .map(({ code, name }) => ({ code, name }));
    const base = toBox(box.data() ?? {});
    const media = [...photos, ...detailed.flatMap((item) => item.photos)];
    const contributors = scannedContributors(base, detailed, media);
    return { ...base, contributors, items: detailed.sort(byCreation), photos, childBoxes };
  }

  createBox(ctx: ToolContext, input: ToolInput<'boxes_create_box'>): Promise<Box> {
    const move = this.moveRef(input.moveId);
    return this.db.runTransaction(async (transaction) => {
      const snapshot = await this.requireMemberIn(transaction, ctx, input.moveId);
      const prefix = input.prefix ?? DEFAULT_BOX_PREFIX;
      let sequence = boxSequencesOf(snapshot.data())[prefix] + 1;
      // Contador defasado (dados antigos), caixas removidas ou lápides: pula códigos já usados.
      while ((await transaction.get(this.boxRef(input.moveId, formatBoxCode(sequence, prefix)))).exists) sequence += 1;
      const { box, document } = newBox(sequence, formatBoxCode(sequence, prefix), input, this.now(), ctx.uid);
      transaction.update(move, { ...boxSequencePatch(prefix, sequence), ...this.touch(ctx) });
      transaction.create(this.boxRef(input.moveId, box.code), { ...document, ...syncStamp() });
      return box;
    });
  }

  async updateBox(ctx: ToolContext, input: ToolInput<'boxes_update_box'>): Promise<Box> {
    const ref = await this.requireBox(ctx, input.moveId, input.boxCode);
    const patch = boxUpdatePatch(input, this.boxTouch(ctx, ref));
    const { parentBoxCode, destinationRoomId } = input;
    if (parentBoxCode === undefined && destinationRoomId === undefined) {
      await ref.update(patch);
      return toBox((await ref.get()).data() ?? {});
    }
    return this.db.runTransaction(async (transaction) => {
      const snapshot = await transaction.get(ref);
      if (!alive(snapshot)) throw missingBoxError(input.boxCode, snapshot.data());
      if (typeof destinationRoomId === 'string')
        validateBoxDestination((await transaction.get(this.apartmentRef(input.moveId))).data(), destinationRoomId);
      if (typeof parentBoxCode === 'string') {
        // Todas as caixas (inclusive removidas) para validar a mãe e detectar ciclos.
        const all = await transaction.get(this.moveRef(input.moveId).collection('boxes'));
        const parents = new Map(all.docs.map((doc) => [doc.id, toBox(doc.data()).parentBoxCode]));
        const parent = all.docs.find((doc) => doc.id === parentBoxCode);
        if (!parent || isDeleted(parent.data())) throw toolErrors.parentBoxNotFound(parentBoxCode);
        const problem = parentBoxProblem(input.boxCode, parentBoxCode, (code) => parents.get(code));
        if (problem === 'self') throw toolErrors.boxInsideItself();
        if (problem === 'cycle') throw toolErrors.boxCycle(parentBoxCode, input.boxCode);
      }
      const current = snapshot.data() ?? {};
      const fields = {
        ...patch,
        ...(parentBoxCode !== undefined ? { parentBoxCode } : {}),
        ...(destinationRoomId !== undefined ? boxDestinationPatch(current, destinationRoomId) : {}),
      };
      transaction.update(ref, fields);
      return toTouchedBox(current, fields, ctx.uid);
    });
  }

  changeBoxCode(ctx: ToolContext, input: ToolInput<'boxes_change_box_code'>): Promise<Box> {
    return changeBoxCode(adminBoxCodeStore(this.db), { ...input, uid: ctx.uid, now: this.now });
  }

  async removeBox(ctx: ToolContext, input: ToolInput<'boxes_remove_box'>) {
    const ref = await this.requireBox(ctx, input.moveId, input.boxCode);
    const removal = this.removal(ctx);
    await ref.update({ ...removal, ...this.boxTouch(ctx, ref) });
    return { removed: true as const, deletedAt: removal.deletedAt, boxCode: input.boxCode };
  }

  // ---- Itens ----

  async addItem(ctx: ToolContext, input: ToolInput<'boxes_add_item'>): Promise<Item> {
    const box = await this.requireBox(ctx, input.moveId, input.boxCode);
    const name = normalizeName(input.name);
    return this.db.runTransaction(async (transaction) => {
      const items = await transaction.get(box.collection('items'));
      const existing = items.docs.find((doc) => !isDeleted(doc.data()) && sameName(str(doc.data().name), name));
      const touch = this.touch(ctx);
      if (existing) {
        const current = toItem(existing.id, existing.data());
        const patch = mergedItemPatch(current, input, touch);
        transaction.update(existing.ref, patch);
        transaction.update(box, this.boxTouch(ctx, box));
        return { ...current, ...patch };
      }
      const ref = box.collection('items').doc();
      const { item, document } = newItem(ref.id, input, touch);
      transaction.create(ref, { ...document, ...syncStamp() });
      transaction.update(box, { ...this.boxTouch(ctx, box), itemCount: FieldValue.increment(1) });
      return item;
    });
  }

  private async requireItem(ctx: ToolContext, input: { moveId: string; boxCode: string; itemId: string }) {
    const box = await this.requireBox(ctx, input.moveId, input.boxCode);
    const ref = box.collection('items').doc(input.itemId);
    const snapshot = await ref.get();
    if (!alive(snapshot)) throw toolErrors.itemNotFound();
    return { box, ref, snapshot };
  }

  async updateItem(ctx: ToolContext, input: ToolInput<'boxes_update_item'>): Promise<Item> {
    const { box, ref } = await this.requireItem(ctx, input);
    const touch = this.touch(ctx);
    const batch = this.db.batch();
    batch.update(ref, itemUpdatePatch(input, touch));
    batch.update(box, this.boxTouch(ctx, box));
    await batch.commit();
    return toItem(ref.id, (await ref.get()).data() ?? {});
  }

  async removeItem(ctx: ToolContext, input: ToolInput<'boxes_remove_item'>) {
    const { box, ref } = await this.requireItem(ctx, input);
    const removal = this.removal(ctx);
    const batch = this.db.batch();
    batch.update(ref, removal);
    batch.update(box, { itemCount: FieldValue.increment(-1), ...this.boxTouch(ctx, box) });
    await batch.commit();
    return { removed: true as const, deletedAt: removal.deletedAt, itemId: input.itemId };
  }

  // ---- Fotos ----

  async listPhotos(ctx: ToolContext, input: ToolInput<'boxes_list_photos'>) {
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
    if (!location) throw toolErrors.invalidPhotoPath();
    const box = location.itemId
      ? (await this.requireItem(ctx, { ...location, itemId: location.itemId })).box
      : await this.requireBox(ctx, location.moveId, location.boxCode);
    const ref = this.db.doc(path);
    const snapshot = await ref.get();
    if (!alive(snapshot)) throw toolErrors.photoNotFound();
    return { ref, snapshot, box, owner: ref.parent.parent as DocumentReference };
  }

  async getPhotoImage(ctx: ToolContext, input: ToolInput<'boxes_get_photo_image'>) {
    const { snapshot } = await this.requirePhoto(ctx, input.path);
    const photo = toPhoto(snapshot);
    const data = await this.files.read(photo.storagePath);
    return { photo, base64: data.toString('base64'), mimeType: photo.contentType };
  }

  async setPhotoDescription(ctx: ToolContext, input: ToolInput<'boxes_set_photo_description'>) {
    const { ref, snapshot, box } = await this.requirePhoto(ctx, input.path);
    const at = this.now();
    const patch = { description: input.description, describedBy: 'ai', describedAt: at, describedSource: mcpMediaSource(at), updatedAt: at };
    const batch = this.db.batch();
    batch.update(ref, { ...patch, ...syncStamp() });
    batch.update(box, { ...contentChanged(at), ...syncStamp() });
    await batch.commit();
    return photoFromDocument(ref.path, ref.id, { ...snapshot.data(), ...patch });
  }

  async setPhotoExtractedText(ctx: ToolContext, input: ToolInput<'boxes_set_photo_extracted_text'>) {
    const { ref, snapshot, box } = await this.requirePhoto(ctx, input.path);
    const at = this.now();
    const patch = { extractedText: input.text, extractedBy: 'ai', extractedAt: at, extractedSource: mcpMediaSource(at), updatedAt: at };
    const batch = this.db.batch();
    batch.update(ref, { ...patch, ...syncStamp() });
    batch.update(box, { ...contentChanged(at), ...syncStamp() });
    await batch.commit();
    return photoFromDocument(ref.path, ref.id, { ...snapshot.data(), ...patch });
  }

  async removePhoto(ctx: ToolContext, input: ToolInput<'boxes_remove_photo'>) {
    const { ref, box, owner } = await this.requirePhoto(ctx, input.path);
    const removal = this.removal(ctx);
    const batch = this.db.batch();
    batch.update(ref, removal);
    batch.update(owner, { photoCount: FieldValue.increment(-1), ...this.touch(ctx) });
    batch.update(box, { ...this.boxTouch(ctx, box), ...contentChanged(removal.deletedAt) });
    await batch.commit();
    return { removed: true as const, deletedAt: removal.deletedAt, path: input.path };
  }

  async uploadPhoto(ctx: ToolContext, input: ToolInput<'boxes_upload_photo'>): Promise<Photo> {
    const box = await this.requireBox(ctx, input.moveId, input.boxCode);
    let owner: DocumentReference = box;
    if (input.itemId) owner = (await this.requireItem(ctx, { ...input, itemId: input.itemId })).ref;
    const data = Buffer.from(input.base64, 'base64');
    if (data.length === 0) throw toolErrors.emptyImage();
    if (data.length > MAX_PHOTO_BYTES) throw toolErrors.imageTooLarge();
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
    try {
      const batch = this.db.batch();
      batch.create(ref, { ...newPhotoDocument(input, storagePath, data.length, ctx.uid, now), ...syncStamp() });
      batch.update(owner, { photoCount: FieldValue.increment(1), updatedAt: now, updatedBy: ctx.uid, ...syncStamp() });
      batch.update(box, { ...this.boxTouch(ctx, box, { updatedAt: now, updatedBy: ctx.uid }), ...contentChanged(now) });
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

  async listAudios(ctx: ToolContext, input: ToolInput<'boxes_list_audios'>) {
    await this.requireMember(ctx, input.moveId);
    const boxes = input.boxCode
      ? [await this.requireBox(ctx, input.moveId, input.boxCode)]
      : (await this.moveRef(input.moveId).collection('boxes').get()).docs
          .filter((doc) => !isDeleted(doc.data()))
          .map((doc) => doc.ref);
    const all = (await Promise.all(boxes.map((box) => this.audiosOf(box)))).flat();
    const audios = input.onlyWithoutTranscript ? all.filter((audio) => audio.transcript === null) : all;
    return { audios: await Promise.all(audios.map((audio) => this.withUrl(ctx, audio))) };
  }

  private async requireAudio(ctx: ToolContext, path: string) {
    const location = parseAudioPath(path);
    if (!location) throw toolErrors.invalidAudioPath();
    const box = await this.requireBox(ctx, location.moveId, location.boxCode);
    const ref = this.db.doc(path);
    const snapshot = await ref.get();
    if (!alive(snapshot)) throw toolErrors.audioNotFound();
    return { ref, snapshot, box };
  }

  async getAudio(ctx: ToolContext, input: ToolInput<'boxes_get_audio'>): Promise<AudioContent> {
    const { snapshot } = await this.requireAudio(ctx, input.path);
    const audio = await this.withUrl(ctx, toAudio(snapshot));
    if (!input.includeContent) return audio;
    return { ...audio, base64: (await this.files.read(audio.storagePath)).toString('base64') };
  }

  async setAudioTranscript(ctx: ToolContext, input: ToolInput<'boxes_set_audio_transcript'>) {
    const { ref, snapshot, box } = await this.requireAudio(ctx, input.path);
    const at = this.now();
    const patch = { transcript: input.transcript, transcribedBy: 'ai', transcribedAt: at, transcribedSource: mcpMediaSource(at), updatedAt: at };
    const batch = this.db.batch();
    batch.update(ref, { ...patch, ...syncStamp() });
    batch.update(box, { ...contentChanged(at), ...syncStamp() });
    await batch.commit();
    return audioFromDocument(ref.path, ref.id, { ...snapshot.data(), ...patch });
  }

  async removeAudio(ctx: ToolContext, input: ToolInput<'boxes_remove_audio'>) {
    const { ref, box } = await this.requireAudio(ctx, input.path);
    const removal = this.removal(ctx);
    const batch = this.db.batch();
    batch.update(ref, removal);
    batch.update(box, { audioCount: FieldValue.increment(-1), ...this.boxTouch(ctx, box), ...contentChanged(removal.deletedAt) });
    await batch.commit();
    return { removed: true as const, deletedAt: removal.deletedAt, path: input.path };
  }

  // ---- Contagens da mudança e pendências de IA ----

  /** Tudo o que está vivo na mudança: caixas, itens, fotos (caixa e item) e áudios. */
  private async scanMove(moveId: string, options: { photos?: boolean; audios?: boolean } = {}): Promise<ScannedBox[]> {
    const { photos: includePhotos = true, audios: includeAudios = true } = options;
    const boxes = (await this.moveRef(moveId).collection('boxes').get()).docs.filter((doc) => !isDeleted(doc.data()));
    const scanned = await Promise.all(
      boxes.map(async (doc) => {
        const [items, photos, audios] = await Promise.all([
          includePhotos ? this.itemsOf(doc.ref) : [],
          includePhotos ? this.photosOf(doc.ref) : [],
          includeAudios ? this.audiosOf(doc.ref) : [],
        ]);
        const withPhotos = await Promise.all(
          items.map(async (item) => ({ item: toItem(item.id, item.data()), photos: await this.photosOf(item.ref) })),
        );
        return { box: toBox(doc.data()), closed: !!doc.data().closed, items: withPhotos.sort((a, b) => byCreation(a.item, b.item)), photos, audios };
      }),
    );
    return scanned.sort((a, b) => bySequence(a.box, b.box));
  }

  async listPendingMedia(ctx: ToolContext, input: ToolInput<'boxes_list_pending_media'>) {
    await this.requireMember(ctx, input.moveId);
    const found = collectPendingMedia(await this.scanMove(input.moveId, {
      photos: input.kinds?.some((kind) => kind !== 'audio_transcript') ?? true,
      audios: input.kinds?.includes('audio_transcript') ?? true,
    }), input.kinds);
    const pending = await Promise.all(
      found.map(async ({ entry, media }) => {
        const link = await this.links.issue(ctx, media);
        return { ...entry, url: link.url, urlExpiresAt: link.expiresAt };
      }),
    );
    return { pending };
  }

  async searchBoxes(ctx: ToolContext, input: ToolInput<'boxes_search'>) {
    const move = await this.requireMember(ctx, input.moveId);
    return searchBoxes(input, await this.scanMove(input.moveId), async () =>
      (await move.ref.collection('embeddings').get()).docs.map((doc) => doc.data()), this.embedQuery);
  }

  async getMove(ctx: ToolContext, input: ToolInput<'move_get'>): Promise<MoveSummary> {
    const move = await this.requireMember(ctx, input.moveId);
    const [scan, apartment, truck] = await Promise.all([
      this.scanMove(input.moveId),
      this.apartmentRef(input.moveId).get(),
      this.truckRef(input.moveId).get(),
    ]);
    return buildMoveSummary(move.id, move.data(), scan, alive(apartment), alive(truck));
  }

  async listPendingReview(ctx: ToolContext, input: ToolInput<'boxes_list_pending_review'>) {
    await this.requireMember(ctx, input.moveId);
    const refs = (await this.moveRef(input.moveId).collection('boxes').orderBy('__name__').get()).docs;
    const boxes = [];
    for (const row of refs) {
      const raw = row.data();
      if (!afterReviewCursor(row.id, input.cursor) || isDeleted(raw) || raw.aiReview?.status === 'validated') continue;
      const [items, photos, audios] = await Promise.all([
        this.itemsOf(row.ref),
        this.photosOf(row.ref),
        this.audiosOf(row.ref),
      ]);
      const withPhotos = await Promise.all(items.map(async (item) => ({
        item: toItem(item.id, item.data()),
        photos: await this.photosOf(item.ref),
      })));
      boxes.push(...buildBoxesForReview([{
        box: toBox(raw), closed: Boolean(raw.closed), items: withPhotos.sort((a, b) => byCreation(a.item, b.item)), photos, audios,
      }]));
      if (boxes.length > (input.limit ?? REVIEW_PAGE_SIZE)) break;
    }
    return pendingReviewResult(input, boxes);
  }

  markBoxAiValidated(ctx: ToolContext, input: ToolInput<'boxes_mark_box_ai_validated'>) {
    const ref = this.boxRef(input.moveId, input.boxCode);
    return this.db.runTransaction(async (transaction) => {
      await this.requireMemberIn(transaction, ctx, input.moveId);
      const snapshot = await transaction.get(ref);
      if (!alive(snapshot)) throw missingBoxError(input.boxCode, snapshot.data());
      // Mídia nova depois da leitura da IA: recusa para não validar o que ela não viu.
      const aiReview = validatedReview(snapshot.data()?.aiReview, input.expectedContentChangedAt, this.now());
      transaction.update(ref, { aiReview, ...this.touch(ctx) });
      return { boxCode: input.boxCode, aiReview };
    });
  }

  // ---- Planta do apartamento (moves/{id}/plans/apartment) ----

  private apartmentRef(moveId: string) {
    return this.moveRef(moveId).collection('plans').doc('apartment');
  }

  async getApartmentPlan(ctx: ToolContext, input: ToolInput<'home_get_plan'>) {
    await this.requireMember(ctx, input.moveId);
    const snapshot = await this.apartmentRef(input.moveId).get();
    return apartmentPlanView(snapshot.exists, snapshot.data());
  }

  async searchFurniture(ctx: ToolContext, input: ToolInput<'home_search_furniture'>) {
    const plan = await this.getApartmentPlan(ctx, input);
    return { furniture: searchFurnitureText(plan.furniture, input.query) };
  }

  /** Lê, altera e regrava o plano numa transação, validando como o app valida. */
  private editPlan<T>(ctx: ToolContext, moveId: string, edit: PlanEdit<T>) {
    const ref = this.apartmentRef(moveId);
    return this.db.runTransaction(async (transaction) => {
      await this.requireMemberIn(transaction, ctx, moveId);
      const snapshot = await transaction.get(ref);
      const { plan, result } = edit(toRawPlan(snapshot.data()));
      validatePlan(plan);
      transaction.set(ref, { ...plan, ...this.touch(ctx) });
      return result;
    });
  }

  addRoom(ctx: ToolContext, input: ToolInput<'home_add_room'>) {
    return this.editPlan(ctx, input.moveId, planEdits.addRoom(input, shortId('room')));
  }

  updateRoom(ctx: ToolContext, input: ToolInput<'home_update_room'>) {
    return this.editPlan(ctx, input.moveId, planEdits.updateRoom(input));
  }

  addFurniture(ctx: ToolContext, input: ToolInput<'home_add_furniture'>) {
    return this.editPlan(ctx, input.moveId, planEdits.addFurniture(input, shortId('f')));
  }

  updateFurniture(ctx: ToolContext, input: ToolInput<'home_update_furniture'>) {
    return this.editPlan(ctx, input.moveId, planEdits.updateFurniture(input));
  }

  removeFurniture(ctx: ToolContext, input: ToolInput<'home_remove_furniture'>) {
    const { deletedAt, deletedBy } = this.removal(ctx);
    return this.editPlan(ctx, input.moveId, planEdits.removeFurniture(input, { deletedAt, deletedBy }));
  }

  // ---- Caminhão (moves/{id}/plans/truck) ----

  private truckRef(moveId: string) {
    return this.moveRef(moveId).collection('plans').doc('truck');
  }

  async getTruckPlan(ctx: ToolContext, input: ToolInput<'truck_get_plan'>) {
    await this.requireMember(ctx, input.moveId);
    return truckView((await this.truckRef(input.moveId).get()).data());
  }

  updateTruckConfig(ctx: ToolContext, input: ToolInput<'truck_update_config'>) {
    const ref = this.truckRef(input.moveId);
    return this.db.runTransaction(async (transaction) => {
      await this.requireMemberIn(transaction, ctx, input.moveId);
      const data = (await transaction.get(ref)).data();
      const patch = truckConfigPatch(data, input, this.touch(ctx));
      // O resultado salvo (placements) é mantido; o app o marca como desatualizado pela assinatura.
      transaction.set(ref, patch, { merge: true });
      return truckView({ ...data, ...patch });
    });
  }
}
