export type CachedMediaKind = 'photo' | 'audio' | 'other';

/** Uso do armazenamento deste aparelho (bytes). `null` quando o navegador não informa. */
export interface DeviceStorageUsage {
  usage: number | null;
  quota: number | null;
  photos: number;
  audios: number;
  /** Modelo de IA baixado para a busca no aparelho (Cache Storage do transformers.js). */
  aiModel: number;
  other: number;
}

/** Cache Storage em que o transformers.js guarda modelos e o runtime WASM. */
export const AI_MODEL_CACHE = 'transformers-cache';

const AUDIO_EXTENSIONS = /\.(webm|ogg|oga|m4a|mp3|wav|aac|opus)$/i;
const IMAGE_EXTENSIONS = /\.(jpe?g|png|webp|gif|heic|heif|avif)$/i;

/**
 * Classifica uma resposta em cache: pelo caminho do Storage (`/photos/` ou `/audios/`),
 * depois pelo contentType e, por fim, pela extensão.
 */
export function classifyCachedEntry(url: string, contentType: string | null): CachedMediaKind {
  let path = url;
  try {
    path = decodeURIComponent(new URL(url).pathname);
  } catch {
    // URL inválida: classifica pelo texto bruto.
  }
  if (path.includes('/audios/')) return 'audio';
  if (path.includes('/photos/')) return 'photo';
  const type = (contentType ?? '').toLowerCase();
  if (type.startsWith('audio/')) return 'audio';
  if (type.startsWith('image/')) return 'photo';
  if (AUDIO_EXTENSIONS.test(path)) return 'audio';
  if (IMAGE_EXTENSIONS.test(path)) return 'photo';
  return 'other';
}
