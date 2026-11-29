/** Códigos e caminhos do contrato (docs/data-model.md). */

export const BOX_CODE_PATTERN = /^CX-\d{3,}$/;

/** Sequência 1 -> CX-001; acima de 999 cresce (CX-1000). */
export function formatBoxCode(sequence: number): string {
  if (!Number.isInteger(sequence) || sequence < 1) throw new RangeError('Sequência inválida.');
  return `CX-${String(sequence).padStart(3, '0')}`;
}

export interface PhotoLocation {
  moveId: string;
  boxCode: string;
  itemId?: string;
  photoId: string;
}

const SEGMENT = '[A-Za-z0-9_-]{1,128}';
const PHOTO_PATH = new RegExp(
  `^moves/(${SEGMENT})/boxes/(CX-\\d{3,})(?:/items/(${SEGMENT}))?/photos/(${SEGMENT})$`,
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

const AUDIO_PATH = new RegExp(`^moves/(${SEGMENT})/boxes/(CX-\\d{3,})/audios/(${SEGMENT})$`);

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
