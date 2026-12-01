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
  url: string;
  text: string | null;
}

export const mediaOrigin = ({ kind, path }: ChatMediaRef) =>
  kind === 'photo' ? parsePhotoPath(path) : audioOrigin(path);

function audioOrigin(path: string) {
  const audio = parseAudioPath(path);
  return audio ? { ...audio, itemId: undefined } : null;
}

const string = (value: unknown) => (typeof value === 'string' && value.trim() ? value : '');
const childKeys = ['photos', 'audios', 'hits', 'items', 'pending', 'boxes'];

/** Read media refs from regular data tool responses, without using their URLs. */
export function collectChatMedia(value: unknown, moveId: string): ChatMediaRef[] {
  const found = new Map<string, ChatMediaRef>();
  function visit(value: unknown, boxName: string, itemName: string) {
    if (Array.isArray(value)) {
      for (const item of value) visit(item, boxName, itemName);
      return;
    }
    if (!value || typeof value !== 'object') return;
    const data = value as Record<string, unknown>;
    const path = string(data.path);
    const photo = path ? parsePhotoPath(path) : null;
    const audio = path && !photo ? parseAudioPath(path) : null;
    if (
      (photo ?? audio)?.moveId === moveId &&
      !found.has(path) &&
      !data.deletedAt &&
      !data.removed
    ) {
      const box = string(data.boxName) || boxName;
      const item = string(data.itemName) || itemName;
      const excerpt = string(data.snippet);
      found.set(path, {
        path,
        kind: photo ? 'photo' : 'audio',
        ...(box ? { boxName: box } : {}),
        ...(photo?.itemId && item ? { itemName: item } : {}),
        ...(excerpt ? { excerpt } : {}),
      });
    }
    for (const key of childKeys) {
      visit(
        data[key],
        (typeof data.code === 'string' ? string(data.name) : '') || boxName,
        key === 'photos' && typeof data.id === 'string' ? string(data.name) || itemName : itemName,
      );
    }
  }
  visit(value, '', '');
  return [...found.values()];
}
