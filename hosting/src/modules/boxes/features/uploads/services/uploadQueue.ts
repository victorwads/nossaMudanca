import { audioStoragePath, baseContentType } from '../../audios/models/audio';
import { photoExtension, photoStoragePath } from '../../photos/models/photo';
import {
  MAX_AUTO_ATTEMPTS,
  UPLOAD_CONCURRENCY,
  UploadFailure,
  backoffDelay,
  createUploadId,
  type StoredUpload,
  type UploadEntry,
  type UploadErrorReason,
  type UploadJob,
  type UploadKind,
} from '../models/upload';
import type { UploadStore } from './uploadStore';

/** O que a tela entrega à fila (foto escolhida/tirada ou áudio gravado). */
export interface UploadInput {
  kind: UploadKind;
  moveId: string;
  boxCode: string;
  itemId?: string | undefined;
  blob: Blob;
  contentType: string;
  fileName?: string;
  durationMs?: number;
  uploadedBy: string;
}

/** Envia o arquivo e cria o documento; precisa ser idempotente pelo `upload.id`. */
export type UploadPerformer = (
  upload: StoredUpload,
  onProgress: (fraction: number) => void,
  signal: AbortSignal,
) => Promise<void>;

export interface UploadQueueOptions {
  store: UploadStore;
  perform: UploadPerformer;
  concurrency?: number;
  maxAutoAttempts?: number;
  backoff?: (attempt: number) => number;
  now?: () => string;
  createId?: () => string;
  isOnline?: () => boolean;
  setTimer?: (run: () => void, ms: number) => unknown;
  clearTimer?: (timer: unknown) => void;
  createPreviewUrl?: (blob: Blob) => string | null;
  revokePreviewUrl?: (url: string) => void;
}

interface Slot {
  stored: StoredUpload;
  entry: UploadEntry;
  /** Já está no IndexedDB (sobrevive a fechar o app). */
  saved: boolean;
  /** Gravado na store (mesmo que só em memória): atualizações de estado vão para lá. */
  inStore: boolean;
  timer: unknown;
  controller: AbortController | null;
}

type Listener = () => void;

function storagePathFor(input: UploadInput, id: string, contentType: string): string {
  if (input.kind === 'audio') return audioStoragePath(input.moveId, input.boxCode, id, contentType);
  const target = { boxCode: input.boxCode, ...(input.itemId ? { itemId: input.itemId } : {}) };
  return photoStoragePath(
    input.moveId,
    target,
    id,
    photoExtension(input.fileName ?? '', contentType),
  );
}

function defaultPreviewUrl(blob: Blob): string | null {
  try {
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

/**
 * Fila global de envios de fotos e áudios, independente das telas: o arquivo é salvo no aparelho
 * antes de qualquer rede e só sai de lá depois que o Storage e o Firestore confirmarem.
 */
export class UploadQueue {
  private readonly slots = new Map<string, Slot>();
  private readonly listeners = new Set<Listener>();
  private readonly completedListeners = new Set<(job: UploadJob) => void>();
  private entries: readonly UploadEntry[] = [];
  private running = 0;
  private user: string | null = null;
  private started: Promise<void> | null = null;
  private disposed = false;
  private readonly options: Required<UploadQueueOptions>;

  constructor(options: UploadQueueOptions) {
    this.options = {
      concurrency: UPLOAD_CONCURRENCY,
      maxAutoAttempts: MAX_AUTO_ATTEMPTS,
      backoff: (attempt) => backoffDelay(attempt),
      now: () => new Date().toISOString(),
      createId: () => createUploadId(),
      isOnline: () => typeof navigator === 'undefined' || navigator.onLine,
      setTimer: (run, ms) => setTimeout(run, ms),
      clearTimer: (timer) => {
        clearTimeout(timer as ReturnType<typeof setTimeout>);
      },
      createPreviewUrl: defaultPreviewUrl,
      revokePreviewUrl: (url) => {
        URL.revokeObjectURL(url);
      },
      ...options,
    };
  }

  /** Envios na fila (mais antigos primeiro). Referência estável entre mudanças. */
  getEntries = (): readonly UploadEntry[] => this.entries;

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Avisado quando um envio chega ao Storage + Firestore (para recarregar a lista). */
  onCompleted(listener: (job: UploadJob) => void): () => void {
    this.completedListeners.add(listener);
    return () => {
      this.completedListeners.delete(listener);
    };
  }

  /** Há envios só na memória (fechar a página agora os perderia). */
  hasUnsaved(): boolean {
    return [...this.slots.values()].some((slot) => !slot.saved);
  }

  /** Usuário logado: só os envios dele são processados (o `uploadedBy` vai no documento). */
  setUser(uid: string | null): void {
    this.user = uid;
    this.pump();
  }

  /** Carrega o que ficou no aparelho (recarregou, fechou o app) e retoma tudo. */
  start(): Promise<void> {
    this.started ??= this.options.store
      .list()
      .then((stored) => {
        for (const upload of stored) {
          if (this.slots.has(upload.id) || this.disposed) continue;
          this.slots.set(upload.id, {
            stored: { ...upload, attempts: 0, lastError: null },
            entry: {
              job: this.jobOf({ ...upload, attempts: 0, lastError: null }),
              state: 'queued',
              progress: 0,
              previewUrl: this.options.createPreviewUrl(upload.blob),
            },
            saved: true,
            inStore: true,
            timer: null,
            controller: null,
          });
        }
        this.emit();
        this.pump();
      })
      .catch(() => undefined);
    return this.started;
  }

  /** Entra na fila na hora; resolve quando já está salvo no aparelho. */
  async enqueue(input: UploadInput): Promise<UploadEntry> {
    const id = this.options.createId();
    const contentType =
      input.kind === 'audio'
        ? baseContentType(input.contentType || input.blob.type)
        : input.contentType || input.blob.type || 'application/octet-stream';
    const stored: StoredUpload = {
      id,
      kind: input.kind,
      moveId: input.moveId,
      boxCode: input.boxCode,
      ...(input.itemId ? { itemId: input.itemId } : {}),
      contentType,
      storagePath: storagePathFor(input, id, contentType),
      sizeBytes: input.blob.size,
      ...(input.durationMs !== undefined ? { durationMs: Math.round(input.durationMs) } : {}),
      uploadedBy: input.uploadedBy,
      createdAt: this.options.now(),
      attempts: 0,
      lastError: null,
      blob: input.blob,
    };
    const slot: Slot = {
      stored,
      entry: {
        job: this.jobOf(stored),
        state: 'saving',
        progress: 0,
        previewUrl: this.options.createPreviewUrl(input.blob),
      },
      saved: false,
      inStore: false,
      timer: null,
      controller: null,
    };
    this.slots.set(id, slot);
    this.emit();
    try {
      // Copia os bytes já: arquivos da câmera podem ser temporários no celular.
      const blob = new Blob([await input.blob.arrayBuffer()], { type: contentType });
      slot.stored = { ...slot.stored, blob };
      if (!this.slots.has(id)) return slot.entry;
      await this.options.store.put(slot.stored);
      slot.inStore = true;
      slot.saved = this.options.store.durable;
    } catch {
      // Sem IndexedDB: segue só na memória (o aviso ao fechar a página continua ativo).
    }
    if (!this.slots.has(id)) {
      await this.options.store.remove(id).catch(() => undefined);
      return slot.entry;
    }
    this.update(slot, { state: 'queued' });
    this.pump();
    return slot.entry;
  }

  /** Volta a tentar um envio com erro (ou que espera o próximo intervalo). */
  retry(id: string): void {
    const slot = this.slots.get(id);
    if (!slot || slot.entry.state === 'uploading' || slot.entry.state === 'saving') return;
    this.requeue(slot);
    this.pump();
  }

  /** Voltou a internet: tenta tudo de novo agora. */
  retryAll(): void {
    for (const slot of this.slots.values()) {
      if (slot.entry.state === 'queued' || slot.entry.state === 'error') this.requeue(slot);
    }
    this.pump();
  }

  /** Remove o envio do aparelho sem enviar. */
  async discard(id: string): Promise<void> {
    const slot = this.slots.get(id);
    if (!slot) return;
    this.drop(slot);
    await this.options.store.remove(id).catch(() => undefined);
  }

  dispose(): void {
    this.disposed = true;
    for (const slot of this.slots.values()) {
      if (slot.timer !== null) this.options.clearTimer(slot.timer);
      slot.controller?.abort();
    }
    this.listeners.clear();
    this.completedListeners.clear();
  }

  private jobOf(stored: StoredUpload): UploadJob {
    const { blob: _blob, ...job } = stored;
    return job;
  }

  private requeue(slot: Slot): void {
    if (slot.timer !== null) this.options.clearTimer(slot.timer);
    slot.timer = null;
    slot.stored = { ...slot.stored, attempts: 0, lastError: null };
    this.update(slot, { state: 'queued', progress: 0 });
    if (slot.inStore) void this.options.store.put(slot.stored).catch(() => undefined);
  }

  private drop(slot: Slot): void {
    const id = slot.stored.id;
    if (slot.timer !== null) this.options.clearTimer(slot.timer);
    slot.controller?.abort();
    this.slots.delete(id);
    if (slot.entry.previewUrl) this.options.revokePreviewUrl(slot.entry.previewUrl);
    this.emit();
  }

  private update(slot: Slot, patch: Partial<Omit<UploadEntry, 'job'>>): void {
    slot.entry = { ...slot.entry, ...patch, job: this.jobOf(slot.stored) };
    if (this.slots.get(slot.stored.id) === slot) this.emit();
  }

  private emit(): void {
    this.entries = [...this.slots.values()]
      .map((slot) => slot.entry)
      .sort((a, b) => a.job.createdAt.localeCompare(b.job.createdAt));
    for (const listener of this.listeners) listener();
  }

  private pump(): void {
    if (this.disposed || !this.options.isOnline()) return;
    for (const slot of this.slots.values()) {
      if (this.running >= this.options.concurrency) return;
      const ready =
        slot.entry.state === 'queued' &&
        slot.timer === null &&
        slot.stored.uploadedBy === this.user;
      if (ready) void this.run(slot);
    }
  }

  private async run(slot: Slot): Promise<void> {
    this.running += 1;
    const controller = new AbortController();
    slot.controller = controller;
    this.update(slot, { state: 'uploading', progress: 0 });
    try {
      await this.options.perform(
        slot.stored,
        (fraction) => {
          if (!controller.signal.aborted) this.update(slot, { progress: fraction });
        },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      // Só sai do aparelho depois do Storage + Firestore; se falhar aqui, o próximo
      // envio do mesmo ID é idempotente (o documento já existe).
      await this.options.store.remove(slot.stored.id).catch(() => undefined);
      const job = this.jobOf(slot.stored);
      this.drop(slot);
      for (const listener of this.completedListeners) listener(job);
    } catch (error) {
      if (controller.signal.aborted) return;
      const reason: UploadErrorReason = error instanceof UploadFailure ? error.reason : 'failed';
      const permanent = error instanceof UploadFailure && error.permanent;
      const attempts = slot.stored.attempts + 1;
      const stop = permanent || attempts >= this.options.maxAutoAttempts;
      slot.stored = { ...slot.stored, attempts, lastError: stop ? reason : null };
      if (slot.inStore) void this.options.store.put(slot.stored).catch(() => undefined);
      if (stop) {
        this.update(slot, { state: 'error', progress: 0 });
      } else {
        this.update(slot, { state: 'queued', progress: 0 });
        slot.timer = this.options.setTimer(() => {
          slot.timer = null;
          this.pump();
        }, this.options.backoff(attempts));
      }
    } finally {
      slot.controller = null;
      this.running -= 1;
      this.pump();
    }
  }
}
