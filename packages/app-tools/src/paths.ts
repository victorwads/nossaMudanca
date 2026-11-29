/** Códigos e caminhos do contrato (docs/data-model.md). */

/**
 * Prefixos do código da caixa (docs/data-model.md, "Prefixos e troca de código da caixa"), com
 * sequências independentes por mudança: CX vai no caminhão (padrão), CR vai no carro, CI é
 * interna (dentro de outra caixa).
 */
export const BOX_PREFIXES = ['CX', 'CR', 'CI'] as const;
export type BoxPrefix = (typeof BOX_PREFIXES)[number];
export const DEFAULT_BOX_PREFIX: BoxPrefix = 'CX';

export const BOX_CODE_PATTERN = /^(CX|CR|CI)-\d{3,}$/;
const BOX_CODE_GROUP = '(?:CX|CR|CI)-\\d{3,}';

/** Sequência 1 -> CX-001; acima de 999 cresce (CX-1000). */
export function formatBoxCode(sequence: number, prefix: BoxPrefix = DEFAULT_BOX_PREFIX): string {
  if (!Number.isInteger(sequence) || sequence < 1) throw new RangeError('Sequência inválida.');
  return `${prefix}-${String(sequence).padStart(3, '0')}`;
}

/** "CR-007" -> { prefix: 'CR', sequence: 7 }; código fora do formato -> null. */
export function parseBoxCode(code: string): { prefix: BoxPrefix; sequence: number } | null {
  const match = /^(CX|CR|CI)-(\d+)$/.exec(code.trim().toUpperCase());
  if (!match?.[1] || !match[2]) return null;
  const sequence = Number(match[2]);
  return sequence > 0 ? { prefix: match[1] as BoxPrefix, sequence } : null;
}

/** Prefixo do código (CX para códigos fora do formato). */
export const boxCodePrefix = (code: string): BoxPrefix => parseBoxCode(code)?.prefix ?? DEFAULT_BOX_PREFIX;

export interface PhotoLocation {
  moveId: string;
  boxCode: string;
  itemId?: string;
  photoId: string;
}

const SEGMENT = '[A-Za-z0-9_-]{1,128}';
const PHOTO_PATH = new RegExp(
  `^moves/(${SEGMENT})/boxes/(${BOX_CODE_GROUP})(?:/items/(${SEGMENT}))?/photos/(${SEGMENT})$`,
);

/** Interpreta o caminho do documento de uma foto (de caixa ou de item). */
export function parsePhotoPath(path: string): PhotoLocation | null {
  const match = PHOTO_PATH.exec(path);
  if (!match) return null;
  const [, moveId = '', boxCode = '', itemId, photoId = ''] = match;
  return itemId ? { moveId, boxCode, itemId, photoId } : { moveId, boxCode, photoId };
}

export interface AudioLocation {
  moveId: string;
  boxCode: string;
  audioId: string;
}

const AUDIO_PATH = new RegExp(`^moves/(${SEGMENT})/boxes/(${BOX_CODE_GROUP})/audios/(${SEGMENT})$`);

/** Interpreta o caminho do documento de um áudio da caixa. */
export function parseAudioPath(path: string): AudioLocation | null {
  const match = AUDIO_PATH.exec(path);
  if (!match) return null;
  const [, moveId = '', boxCode = '', audioId = ''] = match;
  return { moveId, boxCode, audioId };
}

export function photoDocumentPath(location: PhotoLocation): string {
  const owner = location.itemId
    ? `moves/${location.moveId}/boxes/${location.boxCode}/items/${location.itemId}`
    : `moves/${location.moveId}/boxes/${location.boxCode}`;
  return `${owner}/photos/${location.photoId}`;
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/heic': 'heic',
};

export const PHOTO_CONTENT_TYPES = Object.keys(EXTENSIONS) as [string, ...string[]];

/** Storage: mesmo caminho do documento, com extensão. */
export function photoStoragePath(location: PhotoLocation, contentType: string): string {
  const extension = EXTENSIONS[contentType];
  if (!extension) throw new RangeError('Tipo de imagem não suportado.');
  return `${photoDocumentPath(location)}.${extension}`;
}
