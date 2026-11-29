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
  uploadedBy: string;
  createdAt: string;
  /** URL de download (preenchida ao listar). */
  url: string | null;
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

/** Dimensões que cabem em `maxSide` mantendo a proporção (nunca amplia). */
export function fitWithin(
  width: number,
  height: number,
  maxSide: number,
): { width: number; height: number } {
  const scale = Math.min(1, maxSide / Math.max(width, height));
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

export function normalizeDescription(text: string): string | null {
  const value = text.trim().replace(/\s+/g, ' ');
  return value ? value : null;
}
