import { parseAudioPath, parsePhotoPath } from '@nossa-mudanca/app-tools';

/** Stable JSON data for persisted tool entries. Never store download tokens or file bytes. */
export interface ChatMediaRef {
  kind: 'photo' | 'audio';
  path: string;
  boxName?: string;
  itemName?: string;
  caption?: string;
  excerpt?: string;
}

export interface ResolvedChatMedia {
  blob: Blob;
  text: string | null;
  extractedText?: string | null;
}

export const mediaOrigin = ({ kind, path }: ChatMediaRef) =>
  kind === 'photo' ? parsePhotoPath(path) : audioOrigin(path);

function audioOrigin(path: string) {
  const audio = parseAudioPath(path);
  return audio ? { ...audio, itemId: undefined } : null;
}

/** Only selections in the open move can acquire a media preview. */
export function chatMediaReference(
  kind: ChatMediaRef['kind'],
  path: string,
  moveId: string,
): ChatMediaRef | null {
  const ref = { kind, path };
  return mediaOrigin(ref)?.moveId === moveId ? ref : null;
}
