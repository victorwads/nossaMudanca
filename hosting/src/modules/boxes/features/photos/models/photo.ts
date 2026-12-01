import type { MediaSource } from '@nossa-mudanca/app-tools';

/** Onde a foto pertence: à caixa (foto solta) ou a um item da caixa. Coleções diferentes. */
export interface PhotoTarget {
  boxCode: string;
  itemId?: string;
}

export interface Photo {
  id: string;
  storagePath: string;
  contentType: string;
  width: number | null;
  height: number | null;
  /** `null` = pendente de descrição (pode ser descrita pela IA via MCP). */
  description: string | null;
  describedBy: 'user' | 'ai' | null;
  describedSource?: MediaSource | null;
  /** Texto lido na imagem (OCR, via MCP/IA); `''` = verificado, sem texto; `null` = pendente. */
  extractedText: string | null;
  extractedBy: 'user' | 'ai' | null;
  extractedSource?: MediaSource | null;
  uploadedBy: string;
  createdAt: string;
  /** Bytes locais / download autorizado, apenas quando a vista precisar. */
  loadBlob: () => Promise<Blob>;
}

/** Segmentos do caminho (Firestore e Storage) até a coleção `photos` do alvo. */
export function photoCollectionPath(moveId: string, target: PhotoTarget): string[] {
  const box = ['moves', moveId, 'boxes', target.boxCode];
  return target.itemId ? [...box, 'items', target.itemId, 'photos'] : [...box, 'photos'];
}

export function photoStoragePath(
  moveId: string,
  target: PhotoTarget,
  photoId: string,
  ext: string,
): string {
  return `${photoCollectionPath(moveId, target).join('/')}/${photoId}.${ext}`;
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
  'image/heif': 'heif',
  'image/avif': 'avif',
};

/** Extensão do arquivo original: pelo nome; senão pelo tipo; senão "bin". */
export function photoExtension(fileName: string, contentType: string): string {
  const fromName = /\.([a-z0-9]{1,5})$/i.exec(fileName)?.[1]?.toLowerCase();
  if (fromName) return fromName === 'jpeg' ? 'jpg' : fromName;
  return EXTENSIONS[contentType] ?? 'bin';
}

export function normalizeDescription(text: string): string | null {
  const value = text.trim().replace(/\s+/g, ' ');
  return value ? value : null;
}
