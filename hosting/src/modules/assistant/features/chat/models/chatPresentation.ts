import type { ChatEntityRef } from './chatEntity';
import type { ChatMediaRef } from './chatMedia';
import type { ChatEntry } from './chatEntry';

/** Ordered, serializable selection. Material URLs and media data are never supplied by the model. */
export type ChatPresentationItem =
  { kind: 'entity'; ref: ChatEntityRef } | { kind: 'media'; ref: ChatMediaRef };

export const PRESENTATION_TOOL = 'ui_show';
const legacyPresentation = new Set([
  'assistant_show_image',
  'assistant_show_audio',
  'assistant_show_entities',
]);

/** Old tool lookups might have automatic media. Only old explicit presentations are restored. */
export function presentationOf(
  entry: Extract<ChatEntry, { kind: 'tool' }>,
): readonly ChatPresentationItem[] {
  if (entry.status !== 'done') return [];
  if (entry.name === PRESENTATION_TOOL) return entry.presentation ?? [];
  if (!legacyPresentation.has(entry.name)) return [];
  return [
    ...(entry.entities ?? []).map((ref): ChatPresentationItem => ({ kind: 'entity', ref })),
    ...(entry.media ?? []).map((ref): ChatPresentationItem => ({ kind: 'media', ref })),
  ];
}
