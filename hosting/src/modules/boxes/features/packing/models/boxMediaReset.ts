export const mediaTextOrigin = {
  description: 'described',
  extractedText: 'extracted',
  transcript: 'transcribed',
} as const;
export type MediaTextField = keyof typeof mediaTextOrigin;
export interface MediaTextVersion {
  field: MediaTextField;
  text: string;
  at: string | null;
}
export interface MediaResetEntry {
  path: string;
  ownerPath: string;
  fields: MediaTextVersion[];
}
export type MediaResetCounts = Record<MediaTextField, number>;

export const isLiveMediaDoc = (
  data: Record<string, unknown> | undefined,
): data is Record<string, unknown> => Boolean(data && data.deleted !== true && !data.deletedAt);

export function aiTextVersion(
  data: Record<string, unknown>,
  field: MediaTextField,
): MediaTextVersion | null {
  const origin = mediaTextOrigin[field];
  const text = data[field];
  const author = data[`${origin}By`];
  const source = data[`${origin}Source`];
  const via = source && typeof source === 'object' && 'via' in source ? source.via : null;
  if (typeof text !== 'string' || author === 'user' || via === 'manual') return null;
  if (author !== 'ai' && via !== 'mcp' && via !== 'device' && via !== 'cloud' && via !== 'mixed')
    return null;
  const at = data[`${origin}At`];
  return { field, text, at: typeof at === 'string' ? at : null };
}

export function mediaResetCounts(entries: readonly MediaResetEntry[]): MediaResetCounts {
  const counts = { description: 0, extractedText: 0, transcript: 0 };
  for (const entry of entries) for (const { field } of entry.fields) counts[field] += 1;
  return counts;
}
