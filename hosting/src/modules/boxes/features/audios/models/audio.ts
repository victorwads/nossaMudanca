import type { MediaSource } from '@nossa-mudanca/app-tools';

/** Áudio gravado de uma caixa (`moves/{moveId}/boxes/{boxCode}/audios/{audioId}`). */
export interface BoxAudio {
  id: string;
  storagePath: string;
  contentType: string;
  durationMs: number;
  sizeBytes: number;
  /** `null` = transcrição pendente (pode ser feita pela IA via MCP). */
  transcript: string | null;
  transcribedBy: 'user' | 'ai' | null;
  transcribedSource?: MediaSource | null;
  uploadedBy: string;
  createdAt: string;
  /** Bytes locais / download autorizado, apenas quando a vista precisar. */
  loadBlob: () => Promise<Blob>;
}

/** Resultado de uma gravação, antes do envio. */
export interface AudioRecording {
  blob: Blob;
  contentType: string;
  durationMs: number;
}

/** Gravações mais curtas que isso são toques acidentais e são descartadas. */
export const MIN_RECORDING_MS = 500;
/** Limite do Storage para áudios (storage.rules). */
export const MAX_AUDIO_BYTES = 100 * 1024 * 1024;

/** Formatos preferidos, em ordem: Opus em WebM (Chrome/Firefox/Android), MP4/AAC (iOS Safari). */
export const RECORDING_MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/mp4',
  'audio/webm',
  'audio/ogg;codecs=opus',
] as const;

/** Primeiro formato suportado; `null` deixa o navegador escolher. */
export function pickRecordingMimeType(isSupported: (type: string) => boolean): string | null {
  return RECORDING_MIME_TYPES.find((type) => isSupported(type)) ?? null;
}

/** Tipo sem parâmetros (`audio/webm;codecs=opus` → `audio/webm`); vazio vira `audio/webm`. */
export function baseContentType(contentType: string): string {
  const base = contentType.split(';')[0]?.trim().toLowerCase() ?? '';
  return base.startsWith('audio/') ? base : 'audio/webm';
}

export function audioExtension(contentType: string): 'webm' | 'm4a' | 'ogg' {
  const base = baseContentType(contentType);
  if (/mp4|m4a|aac|mpeg/.test(base)) return 'm4a';
  if (base.includes('ogg')) return 'ogg';
  return 'webm';
}

export function isLongEnough(durationMs: number): boolean {
  return durationMs >= MIN_RECORDING_MS;
}

export function audioCollectionPath(moveId: string, boxCode: string): string[] {
  return ['moves', moveId, 'boxes', boxCode, 'audios'];
}

export function audioStoragePath(
  moveId: string,
  boxCode: string,
  audioId: string,
  contentType: string,
): string {
  return `${audioCollectionPath(moveId, boxCode).join('/')}/${audioId}.${audioExtension(contentType)}`;
}

/** Duração como m:ss (ex.: 0:07, 12:30). */
export function formatDuration(durationMs: number): string {
  const total = Math.max(0, Math.round(durationMs / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
