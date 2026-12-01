import { readPendingReviews } from '../../item-review/services/readPendingReviews';
import {
  readLocalCollection,
  readLocalDocument,
  syncStamp,
} from '@/shared/config/firestoreLocalFirst';
import { createMoveModelsStore } from '@/shared/catalog';
import {
  apartmentPlanView,
  AppToolError,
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
  buildMoveSummary,
  byCreation,
  bySequence,
  collectPendingMedia,
  pendingReviewResult,
  REVIEW_PAGE_SIZE,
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
  normalizeName,
  parentBoxProblem,
  parseAudioPath,
  parsePhotoPath,
  photoStoragePath,
  planEdits,
  readNumber,
  readString,
  sameName,
  scannedContributors,
  searchFurnitureText,
  searchBoxes,
  toAudio,
  toBox,
  toItem,
  toMove,
  toolErrors,
  toPhoto,
  toRawPlan,
  toTouchedBox,
  truckConfigPatch,
  truckView,
  validatedReview,
  validatePlan,
  type AppToolsPort,
  type Audio,
  type DocData,
  type Item,
  type Photo,
  type PlanEdit,
  type ScannedBox,
  type ToolContext,
  listMaterials,
  getRegisteredMaterial,
  modelLists,
  modelView,
} from '@nossa-mudanca/app-tools';
import {
  arrayUnion,
  collection,
  deleteField,
  doc,
  getDoc,
  increment,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
  type QueryDocumentSnapshot,
  type DocumentSnapshot,
  type Firestore,
  type Transaction,
} from 'firebase/firestore';
import { createWebBoxCodeStore } from '@/shared/config/webBoxCodeStore';
import { searchActiveFurniture } from '../../embeddings/services/activeFurnitureSearch';
import { embedActiveQuery } from '../../embeddings/services/activeQueryEmbedding';
import { base64ToBytes, bytesToBase64 } from '../models/base64';
import { mediaDownloadFields, type MediaAsset } from '@/shared/media/firebaseMedia';
import type { WebMediaFiles } from './webMediaFiles';

export interface WebAppToolsDeps {
  db: Firestore;
  files: WebMediaFiles;
  now?: () => string;
  newId?: () => string;
}

/** URL de download do Storage não expira (vale até o token do arquivo ser revogado). */
export const DOWNLOAD_URL_EXPIRES_AT = '9999-12-31T23:59:59.999Z';

const alive = (snapshot: DocumentSnapshot | undefined): snapshot is QueryDocumentSnapshot =>
  !!snapshot?.exists() && !isDeleted(snapshot.data());
const photoOf = (snapshot: DocumentSnapshot): Photo =>
  toPhoto(snapshot.ref.path, snapshot.id, snapshot.data());
const audioOf = (snapshot: DocumentSnapshot): Audio =>
  toAudio(snapshot.ref.path, snapshot.id, snapshot.data());

/** As rules negam leitura de quem não é membro (ou de mudança inexistente): vira not_found. */
const isPermissionDenied = (error: unknown) =>
  (error as { code?: unknown } | null)?.code === 'permission-denied';

function denyAsNotFound<T extends object>(port: T): T {
  const wrapped: Record<string, unknown> = {};
  for (const [name, method] of Object.entries(port) as [string, unknown][]) {
    if (typeof method !== 'function') continue;
    wrapped[name] = async (...args: unknown[]): Promise<unknown> => {
      try {
        return await (method as (...params: unknown[]) => Promise<unknown>)(...args);
      } catch (error) {
        if (!(error instanceof AppToolError) && isPermissionDenied(error))
          throw toolErrors.moveNotFound();
        throw error;
      }
    };
  }
  return wrapped as T;
}

/**
 * Porta das ferramentas com o Firestore Web SDK, agindo como o usuário logado (as rules valem).
 * Mesmo comportamento do backend (functions/src/data/firestore-app-tools.ts): as regras puras
 * ficam em @nossa-mudanca/app-tools (documents.ts) e aqui só há leitura e gravação.
 */
export function createWebAppTools({
  db,
  files,
  now = () => new Date().toISOString(),
  newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 12),
}: WebAppToolsDeps) {
  const moveRef = (moveId: string) => doc(db, 'moves', moveId);
  const boxesOf = (moveId: string) => collection(moveRef(moveId), 'boxes');
  const boxRef = (moveId: string, boxCode: string) => doc(boxesOf(moveId), boxCode);
  const apartmentRef = (moveId: string) => doc(moveRef(moveId), 'plans', 'apartment');
  const truckRef = (moveId: string) => doc(moveRef(moveId), 'plans', 'truck');
  const touch = (ctx: ToolContext) => ({ updatedAt: now(), updatedBy: ctx.uid, ...syncStamp() });
  /** Escrita de usuário na caixa ou no conteúdo: updatedAt/updatedBy + uid em contributors. */
  /** Caixas antigas lidas em requireBox: contribuidores derivados a gravar na primeira escrita. */
  const contributorSeeds = new Map<string, string[]>();
  const boxFields = (ctx: ToolContext, box: DocumentReference, at = now()) => {
    const seed = contributorSeeds.get(box.path) ?? [];
    contributorSeeds.delete(box.path);
    return {
      ...boxTouch({ updatedAt: at, updatedBy: ctx.uid }, (...uids) => arrayUnion(...uids), seed),
      ...syncStamp(),
    };
  };
  const removal = (ctx: ToolContext) => {
    const deletedAt = now();
    return {
      deleted: true,
      deletedAt,
      deletedBy: ctx.uid,
      updatedAt: deletedAt,
      updatedBy: ctx.uid,
      ...syncStamp(),
    };
  };

  /** Mudança inexistente e sem acesso dão o mesmo erro (não revela IDs). */
  async function requireMember(ctx: ToolContext, moveId: string) {
    const snapshot = await readLocalDocument(moveRef(moveId), ctx.uid);
    if (!snapshot || !isMember(snapshot.data(), ctx.uid)) throw toolErrors.moveNotFound();
    return snapshot;
  }

  async function requireMemberIn(transaction: Transaction, ctx: ToolContext, moveId: string) {
    const snapshot = await transaction.get(moveRef(moveId));
    if (!snapshot.exists() || !isMember(snapshot.data(), ctx.uid)) throw toolErrors.moveNotFound();
    return snapshot;
  }

  /** Formato antigo: itens em array no documento da caixa vão para a subcoleção. */
  async function migrateLegacyItems(ctx: ToolContext, ref: DocumentReference, data: DocData) {
    if (!Array.isArray(data.items)) return;
    const batch = writeBatch(db);
    for (const raw of data.items as DocData[]) {
      const id = readString(raw.id) || crypto.randomUUID();
      batch.set(doc(ref, 'items', id), {
        name: readString(raw.name),
        quantity: readNumber(raw.quantity, 1),
        photoCount: 0,
        createdAt: readString(data.createdAt, now()),
        updatedAt: now(),
        updatedBy: ctx.uid,
        ...syncStamp(),
      });
    }
    batch.update(ref, { items: deleteField(), itemCount: data.items.length, ...touch(ctx) });
    await batch.commit();
  }

  async function requireBox(ctx: ToolContext, moveId: string, boxCode: string) {
    await requireMember(ctx, moveId);
    const ref = boxRef(moveId, boxCode);
    const snapshot = await readLocalDocument(ref);
    if (!alive(snapshot)) throw missingBoxError(boxCode, snapshot?.data());
    const seed = contributorSeed(snapshot.data());
    if (seed.length) contributorSeeds.set(ref.path, seed);
    await migrateLegacyItems(ctx, ref, snapshot.data());
    return ref;
  }

  async function requireItem(
    ctx: ToolContext,
    input: { moveId: string; boxCode: string; itemId: string },
  ) {
    const box = await requireBox(ctx, input.moveId, input.boxCode);
    const ref = doc(box, 'items', input.itemId);
    const snapshot = await readLocalDocument(ref);
    if (!alive(snapshot)) throw toolErrors.itemNotFound();
    return { box, ref, snapshot };
  }

  async function liveBoxes(moveId: string) {
    return (await readLocalCollection(boxesOf(moveId))).docs.filter(
      (item) => !isDeleted(item.data()),
    );
  }

  async function itemsOf(box: DocumentReference) {
    return (await readLocalCollection(collection(box, 'items'))).docs.filter(
      (item) => !isDeleted(item.data()),
    );
  }

  async function photosOf(owner: DocumentReference): Promise<Photo[]> {
    const snapshot = await readLocalCollection(collection(owner, 'photos'));
    return snapshot.docs
      .filter((item) => !isDeleted(item.data()))
      .map((item) => withDownload(photoOf(item), item))
      .sort(byCreation);
  }

  async function audiosOf(box: DocumentReference): Promise<Audio[]> {
    const snapshot = await readLocalCollection(collection(box, 'audios'));
    return snapshot.docs
      .filter((item) => !isDeleted(item.data()))
      .map((item) => withDownload(audioOf(item), item))
      .sort(byCreation);
  }

  const downloads = new WeakMap<MediaAsset, ReturnType<typeof mediaDownloadFields>>();

  /** DTOs keep download credentials private; only the public URL contract adds them explicitly. */
  function withDownload<T extends MediaAsset>(media: T, snapshot: DocumentSnapshot): T {
    downloads.set(media, mediaDownloadFields(snapshot.data()));
    return media;
  }

  function asset(media: MediaAsset): MediaAsset {
    return { ...media, ...downloads.get(media) };
  }

  async function withUrl<T extends MediaAsset>(ctx: ToolContext, media: T) {
    const url = await files.url(ctx.uid, asset(media)).catch(() => '');
    return { ...media, url, urlExpiresAt: DOWNLOAD_URL_EXPIRES_AT };
  }

  async function requirePhoto(ctx: ToolContext, path: string) {
    const location = parsePhotoPath(path);
    if (!location) throw toolErrors.invalidPhotoPath();
    const box = location.itemId
      ? (await requireItem(ctx, { ...location, itemId: location.itemId })).box
      : await requireBox(ctx, location.moveId, location.boxCode);
    const ref = doc(db, path);
    const snapshot = await readLocalDocument(ref);
    if (!alive(snapshot)) throw toolErrors.photoNotFound();
    const owner = ref.parent.parent ?? box;
    return { ref, snapshot, box, owner };
  }

  async function requireAudio(ctx: ToolContext, path: string) {
    const location = parseAudioPath(path);
    if (!location) throw toolErrors.invalidAudioPath();
    const box = await requireBox(ctx, location.moveId, location.boxCode);
    const ref = doc(db, path);
    const snapshot = await readLocalDocument(ref);
    if (!alive(snapshot)) throw toolErrors.audioNotFound();
    return { ref, snapshot, box };
  }

  /** Tudo o que está vivo na mudança: caixas, itens, fotos (caixa e item) e áudios. */
  async function scanMove(moveId: string): Promise<ScannedBox[]> {
    const scanned = await Promise.all(
      (await liveBoxes(moveId)).map(async (box) => {
        const [items, photos, audios] = await Promise.all([
          itemsOf(box.ref),
          photosOf(box.ref),
          audiosOf(box.ref),
        ]);
        const withPhotos = await Promise.all(
          items.map(async (item) => ({
            item: toItem(item.id, item.data()),
            photos: await photosOf(item.ref),
          })),
        );
        return {
          box: toBox(box.data()),
          closed: !!box.data().closed,
          items: withPhotos.sort((a, b) => byCreation(a.item, b.item)),
          photos,
          audios,
        };
      }),
    );
    return scanned.sort((a, b) => bySequence(a.box, b.box));
  }

  /** Lê, altera e regrava a planta numa transação, validando como o app valida. */
  function editPlan<T>(ctx: ToolContext, moveId: string, edit: PlanEdit<T>): Promise<T> {
    const ref = apartmentRef(moveId);
    return runTransaction(db, async (transaction) => {
      await requireMemberIn(transaction, ctx, moveId);
      const snapshot = await transaction.get(ref);
      const { plan, result } = edit(toRawPlan(snapshot.data()));
      validatePlan(plan);
      transaction.set(ref, { ...plan, ...touch(ctx) });
      return result;
    });
  }

  /** Mãe atual de cada caixa na cadeia acima de `parentCode` (inclusive removidas), lida na transação. */
  async function ancestry(
    transaction: Transaction,
    moveId: string,
    code: string,
    parentCode: string,
  ) {
    const parents = new Map<string, string | null>();
    const parent = await transaction.get(boxRef(moveId, parentCode));
    if (!parent.exists() || isDeleted(parent.data()))
      throw toolErrors.parentBoxNotFound(parentCode);
    let next = toBox(parent.data()).parentBoxCode;
    parents.set(parentCode, next);
    while (next && next !== code && !parents.has(next)) {
      const snapshot = await transaction.get(boxRef(moveId, next));
      const parentOfNext = snapshot.exists() ? toBox(snapshot.data()).parentBoxCode : null;
      parents.set(next, parentOfNext);
      next = parentOfNext;
    }
    return parents;
  }

  const modelsStore = createMoveModelsStore(db);
  const port: AppToolsPort = {
    listMaterials,
    getMaterial: getRegisteredMaterial,
    async listModels(ctx, { moveId }) {
      await requireMember(ctx, moveId);
      return modelLists((await modelsStore.list(moveId)).models);
    },
    async createModel(ctx, { moveId, model }) {
      await requireMember(ctx, moveId);
      const created = await modelsStore.create(moveId, model);
      if (!created)
        throw new AppToolError(
          'conflict',
          'Já existe um modelo com este nome ou o ID é reservado.',
        );
      return modelView(created);
    },
    async updateModel(ctx, { moveId, modelId, model }) {
      await requireMember(ctx, moveId);
      const updated = await modelsStore.replace(moveId, modelId, model);
      if (!updated) throw new AppToolError('not_found', 'Modelo não encontrado nesta mudança.');
      return modelView(updated);
    },

    // ---- Mudanças (nunca excluídas) ----
    async listMoves(ctx) {
      const moves = collection(db, 'moves');
      const snapshot = await readLocalCollection(
        query(moves, where('members', 'array-contains', ctx.uid)),
        moves.path,
        { owner: ctx.uid },
      );
      return { moves: snapshot.docs.map((item) => toMove(item.id, item.data())) };
    },

    async createMove(ctx, input) {
      const ref = doc(collection(db, 'moves'));
      await setDoc(ref, {
        ...newMoveDocument(ctx, input),
        ...touch(ctx),
        createdAt: serverTimestamp(),
      });
      return toMove(ref.id, (await getDoc(ref)).data());
    },

    async updateMove(ctx, input) {
      const snapshot = await requireMember(ctx, input.moveId);
      await updateDoc(snapshot.ref, moveUpdatePatch(snapshot.data() ?? {}, input, touch(ctx)));
      return toMove(snapshot.id, (await getDoc(snapshot.ref)).data());
    },

    // ---- Caixas ----
    async listBoxes(ctx, input) {
      await requireMember(ctx, input.moveId);
      const boxes = (await liveBoxes(input.moveId)).map((item) => toBox(item.data()));
      return { boxes: boxes.sort(bySequence) };
    },

    async getBox(ctx, input) {
      const ref = await requireBox(ctx, input.moveId, input.boxCode);
      const [box, items, photos, childDocs] = await Promise.all([
        readLocalDocument(ref),
        itemsOf(ref),
        photosOf(ref),
        readLocalCollection(boxesOf(input.moveId)),
      ]);
      const detailed = await Promise.all(
        items.map(async (item) => ({
          ...toItem(item.id, item.data()),
          photos: await photosOf(item.ref),
        })),
      );
      const childBoxes = childDocs.docs
        .filter((item) => !isDeleted(item.data()) && item.data().parentBoxCode === input.boxCode)
        .map((item) => toBox(item.data()))
        .sort(bySequence)
        .map(({ code, name }) => ({ code, name }));
      const base = toBox(box?.data());
      const media = [...photos, ...detailed.flatMap((item) => item.photos)];
      const contributors = scannedContributors(base, detailed, media);
      return { ...base, contributors, items: detailed.sort(byCreation), photos, childBoxes };
    },

    createBox(ctx, input) {
      return runTransaction(db, async (transaction) => {
        const snapshot = await requireMemberIn(transaction, ctx, input.moveId);
        const prefix = input.prefix ?? DEFAULT_BOX_PREFIX;
        let sequence = boxSequencesOf(snapshot.data())[prefix] + 1;
        // Contador defasado (dados antigos), caixas removidas ou lápides: pula códigos já usados.
        while (
          (await transaction.get(boxRef(input.moveId, formatBoxCode(sequence, prefix)))).exists()
        )
          sequence += 1;
        const code = formatBoxCode(sequence, prefix);
        const { box, document } = newBox(sequence, code, input, now(), ctx.uid);
        transaction.update(moveRef(input.moveId), {
          ...boxSequencePatch(prefix, sequence),
          ...touch(ctx),
        });
        transaction.set(boxRef(input.moveId, code), { ...document, ...syncStamp() });
        return box;
      });
    },

    async updateBox(ctx, input) {
      const ref = await requireBox(ctx, input.moveId, input.boxCode);
      const patch = boxUpdatePatch(input, boxFields(ctx, ref));
      const { parentBoxCode, destinationRoomId } = input;
      if (parentBoxCode === undefined && destinationRoomId === undefined) {
        await updateDoc(ref, patch);
        return toBox((await getDoc(ref)).data());
      }
      return runTransaction(db, async (transaction) => {
        const current = await transaction.get(ref);
        if (!alive(current)) throw missingBoxError(input.boxCode, current.data());
        if (typeof destinationRoomId === 'string')
          validateBoxDestination(
            (await transaction.get(apartmentRef(input.moveId))).data(),
            destinationRoomId,
          );
        if (typeof parentBoxCode === 'string') {
          const parents = await ancestry(transaction, input.moveId, input.boxCode, parentBoxCode);
          const problem = parentBoxProblem(input.boxCode, parentBoxCode, (code) =>
            parents.get(code),
          );
          if (problem === 'self') throw toolErrors.boxInsideItself();
          if (problem === 'cycle') throw toolErrors.boxCycle(parentBoxCode, input.boxCode);
        }
        const data = current.data();
        const fields = {
          ...patch,
          ...(parentBoxCode !== undefined ? { parentBoxCode } : {}),
          ...(destinationRoomId !== undefined ? boxDestinationPatch(data, destinationRoomId) : {}),
        };
        transaction.update(ref, fields);
        return toTouchedBox(data, fields, ctx.uid);
      });
    },

    changeBoxCode(ctx, input) {
      return changeBoxCode(createWebBoxCodeStore(db), { ...input, uid: ctx.uid, now });
    },

    async removeBox(ctx, input) {
      const ref = await requireBox(ctx, input.moveId, input.boxCode);
      const fields = removal(ctx);
      await updateDoc(ref, { ...fields, ...boxFields(ctx, ref, fields.deletedAt) });
      return { removed: true as const, deletedAt: fields.deletedAt, boxCode: input.boxCode };
    },

    // ---- Itens ----
    async addItem(ctx, input) {
      const box = await requireBox(ctx, input.moveId, input.boxCode);
      const name = normalizeName(input.name);
      // O SDK web não lê consultas em transação: acha o homônimo antes e relê o documento nela.
      const existing = (await itemsOf(box)).find((item) =>
        sameName(readString(item.data().name), name),
      );
      return runTransaction(db, async (transaction): Promise<Item> => {
        const fields = touch(ctx);
        if (existing) {
          const snapshot = await transaction.get(existing.ref);
          if (alive(snapshot)) {
            const current = toItem(snapshot.id, snapshot.data());
            const patch = mergedItemPatch(current, input, fields);
            transaction.update(existing.ref, patch);
            transaction.update(box, boxFields(ctx, box, fields.updatedAt));
            return { ...current, ...patch };
          }
        }
        const ref = doc(collection(box, 'items'));
        const { item, document } = newItem(ref.id, input, fields);
        transaction.set(ref, { ...document, ...syncStamp() });
        transaction.update(box, {
          ...boxFields(ctx, box, fields.updatedAt),
          itemCount: increment(1),
        });
        return item;
      });
    },

    async updateItem(ctx, input) {
      const { box, ref } = await requireItem(ctx, input);
      const fields = touch(ctx);
      const batch = writeBatch(db);
      batch.update(ref, itemUpdatePatch(input, fields));
      batch.update(box, boxFields(ctx, box, fields.updatedAt));
      await batch.commit();
      return toItem(ref.id, (await getDoc(ref)).data());
    },

    async removeItem(ctx, input) {
      const { box, ref } = await requireItem(ctx, input);
      const fields = removal(ctx);
      const batch = writeBatch(db);
      batch.update(ref, fields);
      batch.update(box, { itemCount: increment(-1), ...boxFields(ctx, box) });
      await batch.commit();
      return { removed: true as const, deletedAt: fields.deletedAt, itemId: input.itemId };
    },

    // ---- Fotos ----
    async listPhotos(ctx, input) {
      await requireMember(ctx, input.moveId);
      const owners: DocumentReference[] = [];
      if (input.boxCode && input.itemId) {
        const { boxCode, itemId } = input;
        owners.push((await requireItem(ctx, { moveId: input.moveId, boxCode, itemId })).ref);
      } else {
        const boxes = input.boxCode
          ? [await requireBox(ctx, input.moveId, input.boxCode)]
          : (await liveBoxes(input.moveId)).map((item) => item.ref);
        for (const box of boxes) owners.push(box, ...(await itemsOf(box)).map((item) => item.ref));
      }
      const all = (await Promise.all(owners.map(photosOf))).flat();
      const photos = input.onlyWithoutDescription ? all.filter((photo) => !photo.description) : all;
      return { photos: await Promise.all(photos.map((photo) => withUrl(ctx, photo))) };
    },

    async getPhotoImage(ctx, input) {
      const { snapshot } = await requirePhoto(ctx, input.path);
      const photo = photoOf(snapshot);
      const data = new Uint8Array(
        await (await files.blob(ctx.uid, asset(withDownload(photo, snapshot)))).arrayBuffer(),
      );
      return { photo, base64: bytesToBase64(data), mimeType: photo.contentType };
    },

    async setPhotoDescription(ctx, input) {
      const { ref, box } = await requirePhoto(ctx, input.path);
      const at = now();
      const batch = writeBatch(db);
      batch.update(ref, {
        description: input.description,
        describedBy: 'ai',
        describedAt: at,
        updatedAt: at,
        ...syncStamp(),
        describedSource: mcpMediaSource(at),
      });
      batch.update(box, { ...contentChanged(at), ...syncStamp() });
      await batch.commit();
      return photoOf(await getDoc(ref));
    },

    async setPhotoExtractedText(ctx, input) {
      const { ref, box } = await requirePhoto(ctx, input.path);
      const at = now();
      const batch = writeBatch(db);
      batch.update(ref, {
        extractedText: input.text,
        extractedBy: 'ai',
        extractedAt: at,
        updatedAt: at,
        ...syncStamp(),
        extractedSource: mcpMediaSource(at),
      });
      batch.update(box, { ...contentChanged(at), ...syncStamp() });
      await batch.commit();
      return photoOf(await getDoc(ref));
    },

    async uploadPhoto(ctx, input) {
      const box = await requireBox(ctx, input.moveId, input.boxCode);
      const owner = input.itemId
        ? (await requireItem(ctx, { ...input, itemId: input.itemId })).ref
        : box;
      const data = base64ToBytes(input.base64);
      if (!data?.length) throw toolErrors.emptyImage();
      if (data.length > MAX_PHOTO_BYTES) throw toolErrors.imageTooLarge();
      const ref = doc(collection(owner, 'photos'));
      const storagePath = photoStoragePath(
        {
          moveId: input.moveId,
          boxCode: input.boxCode,
          ...(input.itemId ? { itemId: input.itemId } : {}),
          photoId: ref.id,
        },
        input.contentType,
      );
      const download = await files.upload(storagePath, data, input.contentType);
      const at = now();
      try {
        const batch = writeBatch(db);
        batch.set(ref, {
          ...newPhotoDocument(input, storagePath, data.length, ctx.uid, at),
          ...syncStamp(),
          ...download,
        });
        batch.update(owner, {
          photoCount: increment(1),
          updatedAt: at,
          updatedBy: ctx.uid,
          ...syncStamp(),
        });
        batch.update(box, { ...boxFields(ctx, box, at), ...contentChanged(at) });
        await batch.commit();
      } catch (error) {
        await files.remove(storagePath).catch(() => undefined);
        throw error;
      }
      return photoOf(await getDoc(ref));
    },

    async removePhoto(ctx, input) {
      const { ref, box, owner, snapshot } = await requirePhoto(ctx, input.path);
      const fields = removal(ctx);
      const batch = writeBatch(db);
      batch.update(ref, fields);
      batch.update(owner, { photoCount: increment(-1), ...touch(ctx) });
      batch.update(box, { ...boxFields(ctx, box), ...contentChanged(fields.deletedAt) });
      await batch.commit();
      await files.forget(readString(snapshot.data().storagePath));
      return { removed: true as const, deletedAt: fields.deletedAt, path: input.path };
    },

    // ---- Áudios da caixa ----
    async listAudios(ctx, input) {
      await requireMember(ctx, input.moveId);
      const boxes = input.boxCode
        ? [await requireBox(ctx, input.moveId, input.boxCode)]
        : (await liveBoxes(input.moveId)).map((item) => item.ref);
      const all = (await Promise.all(boxes.map(audiosOf))).flat();
      const audios = input.onlyWithoutTranscript
        ? all.filter((audio) => audio.transcript === null)
        : all;
      return { audios: await Promise.all(audios.map((audio) => withUrl(ctx, audio))) };
    },

    async getAudio(ctx, input) {
      const { snapshot } = await requireAudio(ctx, input.path);
      const source = withDownload(audioOf(snapshot), snapshot);
      const audio = await withUrl(ctx, source);
      if (!input.includeContent) return audio;
      const data = await files.blob(ctx.uid, asset(source));
      return { ...audio, base64: bytesToBase64(new Uint8Array(await data.arrayBuffer())) };
    },

    async setAudioTranscript(ctx, input) {
      const { ref, box } = await requireAudio(ctx, input.path);
      const at = now();
      const batch = writeBatch(db);
      batch.update(ref, {
        transcript: input.transcript,
        transcribedBy: 'ai',
        transcribedAt: at,
        updatedAt: at,
        ...syncStamp(),
        transcribedSource: mcpMediaSource(at),
      });
      batch.update(box, { ...contentChanged(at), ...syncStamp() });
      await batch.commit();
      return audioOf(await getDoc(ref));
    },

    async removeAudio(ctx, input) {
      const { ref, box, snapshot } = await requireAudio(ctx, input.path);
      const fields = removal(ctx);
      const batch = writeBatch(db);
      batch.update(ref, fields);
      batch.update(box, {
        audioCount: increment(-1),
        ...boxFields(ctx, box),
        ...contentChanged(fields.deletedAt),
      });
      await batch.commit();
      await files.forget(readString(snapshot.data().storagePath));
      return { removed: true as const, deletedAt: fields.deletedAt, path: input.path };
    },

    // ---- Contagens da mudança e pendências de IA ----
    async listPendingMedia(ctx, input) {
      await requireMember(ctx, input.moveId);
      const found = collectPendingMedia(await scanMove(input.moveId), input.kinds);
      const pending = await Promise.all(
        found.map(async ({ entry, media }) => {
          const { url, urlExpiresAt } = await withUrl(ctx, media);
          return { ...entry, url, urlExpiresAt };
        }),
      );
      return { pending };
    },

    async searchBoxes(ctx, input) {
      const move = await requireMember(ctx, input.moveId);
      return searchBoxes(
        input,
        await scanMove(input.moveId),
        async () =>
          (await readLocalCollection(collection(move.ref, 'embeddings'))).docs.map((doc) =>
            doc.data(),
          ),
        (query) => embedActiveQuery(input.moveId, query),
      );
    },

    async getMove(ctx, input) {
      const snapshot = await requireMember(ctx, input.moveId);
      const [scan, apartment, truck] = await Promise.all([
        scanMove(input.moveId),
        readLocalDocument(apartmentRef(input.moveId)),
        readLocalDocument(truckRef(input.moveId)),
      ]);
      return buildMoveSummary(snapshot.id, snapshot.data(), scan, alive(apartment), alive(truck));
    },

    async listPendingReview(ctx, input) {
      await requireMember(ctx, input.moveId);
      const { boxes, complete } = await readPendingReviews(db, input.moveId, undefined, undefined, {
        limit: input.limit ?? REVIEW_PAGE_SIZE,
        cursor: input.cursor,
      });
      if (!complete)
        throw new AppToolError(
          'conflict',
          'A réplica das caixas ainda não está atualizada. Aguarde a sincronização e tente novamente.',
        );
      return pendingReviewResult(input, boxes);
    },

    markBoxAiValidated(ctx, input) {
      const ref = boxRef(input.moveId, input.boxCode);
      return runTransaction(db, async (transaction) => {
        await requireMemberIn(transaction, ctx, input.moveId);
        const snapshot = await transaction.get(ref);
        if (!alive(snapshot)) throw missingBoxError(input.boxCode, snapshot.data());
        // Mídia nova depois da leitura da IA: recusa para não validar o que ela não viu.
        const aiReview = validatedReview(
          snapshot.data().aiReview,
          input.expectedContentChangedAt,
          now(),
        );
        transaction.update(ref, { aiReview, ...touch(ctx) });
        return { boxCode: input.boxCode, aiReview };
      });
    },

    // ---- Planta do apartamento (moves/{id}/plans/apartment) ----
    async getApartmentPlan(ctx, input) {
      await requireMember(ctx, input.moveId);
      const snapshot = await readLocalDocument(apartmentRef(input.moveId));
      return apartmentPlanView(alive(snapshot), snapshot?.data());
    },

    async searchFurniture(ctx, input) {
      const plan = await port.getApartmentPlan(ctx, input);
      const exact = searchFurnitureText(plan.furniture, input.query);
      if (exact.length || !plan.furniture.length) return { furniture: exact };
      // Text is always available (including on the server). Browser-only fallback reuses the
      // consented embedding index, but returns current plan data, never stale indexed text.
      const hits = await searchActiveFurniture(input.moveId, input.query);
      const current = new Map(plan.furniture.map((item) => [item.id, item]));
      return { furniture: hits.flatMap(({ id }) => current.get(id) ?? []) };
    },

    addRoom(ctx, input) {
      return editPlan(ctx, input.moveId, planEdits.addRoom(input, 'room-' + newId()));
    },

    updateRoom(ctx, input) {
      return editPlan(ctx, input.moveId, planEdits.updateRoom(input));
    },

    addFurniture(ctx, input) {
      return editPlan(ctx, input.moveId, planEdits.addFurniture(input, 'f-' + newId()));
    },

    updateFurniture(ctx, input) {
      return editPlan(ctx, input.moveId, planEdits.updateFurniture(input));
    },

    removeFurniture(ctx, input) {
      const { deletedAt, deletedBy } = removal(ctx);
      return editPlan(
        ctx,
        input.moveId,
        planEdits.removeFurniture(input, { deletedAt, deletedBy }),
      );
    },

    // ---- Caminhão (moves/{id}/plans/truck) ----
    async getTruckPlan(ctx, input) {
      await requireMember(ctx, input.moveId);
      return truckView((await readLocalDocument(truckRef(input.moveId)))?.data());
    },

    updateTruckConfig(ctx, input) {
      const ref = truckRef(input.moveId);
      return runTransaction(db, async (transaction) => {
        await requireMemberIn(transaction, ctx, input.moveId);
        const data = (await transaction.get(ref)).data();
        const patch = truckConfigPatch(data, input, touch(ctx));
        // O resultado salvo (placements) é mantido; o app o marca como desatualizado pela assinatura.
        transaction.set(ref, patch, { merge: true });
        return truckView({ ...data, ...patch });
      });
    },
  };

  return denyAsNotFound({
    ...port,
    /** Presentation reads exact references, not a box scan or a Storage download. */
    async readBoxReference(ctx: ToolContext, moveId: string, code: string, itemId?: string) {
      await requireMember(ctx, moveId);
      const ref = boxRef(moveId, code);
      const box = await readLocalDocument(ref);
      if (!alive(box)) throw missingBoxError(code, box?.data());
      if (!itemId) return toBox(box.data()).name;
      const item = await readLocalDocument(doc(ref, 'items', itemId));
      if (!alive(item)) throw toolErrors.itemNotFound();
      return toItem(item.id, item.data()).name;
    },
    async readMediaReference(ctx: ToolContext, path: string) {
      if (parsePhotoPath(path)) await requirePhoto(ctx, path);
      else await requireAudio(ctx, path);
    },
    async readMoveReference(ctx: ToolContext, moveId: string) {
      const move = await requireMember(ctx, moveId);
      return toMove(move.id, move.data()).name;
    },
    /** Chat previews reauthorize from the Firestore path, never from a saved URL/Storage path. */
    async resolveMedia(ctx: ToolContext, path: string) {
      if (parsePhotoPath(path)) {
        const { snapshot } = await requirePhoto(ctx, path);
        const photo = photoOf(snapshot);
        const blob = await files.blob(ctx.uid, asset(withDownload(photo, snapshot)));
        return { blob, text: photo.description, extractedText: photo.extractedText };
      }
      const { snapshot } = await requireAudio(ctx, path);
      const audio = audioOf(snapshot);
      const blob = await files.blob(ctx.uid, asset(withDownload(audio, snapshot)));
      return { blob, text: audio.transcript };
    },
  });
}
