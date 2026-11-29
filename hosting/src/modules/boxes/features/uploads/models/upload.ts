/** Tipo de mídia na fila de envio. */
export type UploadKind = 'photo' | 'audio';

/**
 * Envio na fila global (IndexedDB `nossa-mudanca-uploads`). O `id` é o ID final do documento
 * (photoId/audioId), gerado na entrada da fila: reenviar o mesmo job nunca duplica a mídia.
 */
export interface UploadJob {
  id: string;
  kind: UploadKind;
  moveId: string;
  boxCode: string;
  /** Só fotos de item. */
  itemId?: string;
  contentType: string;
  /** Caminho no Storage (mesmo formato dos repositórios de fotos/áudios). */
  storagePath: string;
  sizeBytes: number;
  /** Só áudios. */
  durationMs?: number;
  uploadedBy: string;
  /** Momento da captura (vira o `createdAt` do documento). */
  createdAt: string;
  /** Tentativas feitas desde a última retomada manual ou abertura do app. */
  attempts: number;
  /** Última falha que parou as tentativas automáticas. */
  lastError: UploadErrorReason | null;
}

/** Job persistido: metadados + o arquivo. */
export interface StoredUpload extends UploadJob {
  blob: Blob;
}

/**
 * - `saving`: gravando no aparelho (ainda pode se perder se a página fechar);
 * - `queued`: salvo no aparelho, aguardando vez/rede;
 * - `uploading`: enviando agora;
 * - `error`: parou de tentar sozinho; o usuário pode tentar de novo ou descartar.
 */
export type UploadState = 'saving' | 'queued' | 'uploading' | 'error';

/** `gone`: a caixa ou o item não existe mais. `failed`: rede/servidor (pode tentar de novo). */
export type UploadErrorReason = 'gone' | 'denied' | 'failed';

export interface UploadEntry {
  job: UploadJob;
  state: UploadState;
  /** 0 a 1 (bytes enviados ao Storage). */
  progress: number;
  /** URL local (`blob:`) do arquivo para pré-visualizar enquanto não sobe. */
  previewUrl: string | null;
}

export class UploadFailure extends Error {
  constructor(readonly reason: UploadErrorReason) {
    super(`Falha no envio: ${reason}`);
  }
  /** Falhas que não melhoram tentando de novo sozinho. */
  get permanent(): boolean {
    return this.reason !== 'failed';
  }
}

const AUTO_ID_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

/** ID no formato dos IDs automáticos do Firestore (20 caracteres). */
export function createUploadId(
  random: (bytes: Uint8Array) => Uint8Array = (bytes) => crypto.getRandomValues(bytes),
): string {
  const bytes = random(new Uint8Array(20));
  return Array.from(bytes, (byte) => AUTO_ID_CHARS[byte % AUTO_ID_CHARS.length] ?? 'A').join('');
}

/** Espera antes da tentativa `attempt` (1, 2, 4, 8… s, no máximo 60 s). */
export function backoffDelay(attempt: number, baseMs = 1000, maxMs = 60_000): number {
  return Math.min(maxMs, baseMs * 2 ** Math.max(0, attempt - 1));
}

/** Tentativas automáticas antes de mostrar o erro (o job continua salvo no aparelho). */
export const MAX_AUTO_ATTEMPTS = 6;

/** Envios ao mesmo tempo. */
export const UPLOAD_CONCURRENCY = 3;

export function isPending(entry: UploadEntry): boolean {
  return entry.state !== 'error';
}

/** Progresso geral (por bytes) dos envios ainda não concluídos. */
export function overallProgress(entries: readonly UploadEntry[]): number {
  const total = entries.reduce((sum, entry) => sum + entry.job.sizeBytes, 0);
  if (total === 0) return 0;
  const sent = entries.reduce((sum, entry) => sum + entry.job.sizeBytes * entry.progress, 0);
  return sent / total;
}
