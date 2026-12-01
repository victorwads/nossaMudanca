import type { ChatEntry } from '../models/chatEntry';
import {
  PRESENTATION_TOOL,
  presentationOf,
  type ChatPresentationItem,
} from '../models/chatPresentation';

type Reply = Extract<ChatEntry, { kind: 'assistant' }> & {
  highlight?: { before: string; after: string; items: ChatPresentationItem[] };
};
type TimelineEntry =
  | Exclude<ChatEntry, { kind: 'assistant' }>
  | Reply
  | { id: string; kind: 'references'; items: ChatPresentationItem[] };

/** Keep selections within one turn. The stored call arguments also work on history replay. */
export function chatTimeline(entries: readonly ChatEntry[]): TimelineEntry[] {
  const timeline: TimelineEntry[] = [];
  let pending: { id: string; inline: boolean; items: readonly ChatPresentationItem[] }[] = [];
  const flush = (reply?: Reply) => {
    const inline = reply ? pending.filter((p) => p.inline).flatMap((p) => p.items) : [];
    if (reply && inline.length) {
      const split = /\n\s*\n/.exec(reply.text);
      const before = split ? reply.text.slice(0, split.index) : reply.text;
      const after = split ? reply.text.slice(split.index + split[0].length) : '';
      timeline.push({ ...reply, highlight: { before, after, items: inline } });
    } else if (reply) timeline.push(reply);
    const links = reply ? pending.filter((p) => !p.inline) : pending;
    const first = links[0];
    if (first)
      timeline.push({ id: first.id, kind: 'references', items: links.flatMap((p) => p.items) });
    pending = [];
  };
  for (const entry of entries) {
    if (entry.kind === 'tool') {
      const items = presentationOf(entry);
      if (items.length) {
        pending.push({
          id: entry.id,
          inline: entry.name === PRESENTATION_TOOL && entry.args.display === 'inline',
          items,
        });
        continue;
      }
    }
    if (entry.kind === 'assistant') {
      flush(entry);
      continue;
    }
    if (entry.kind === 'user' || entry.kind === 'error') flush();
    timeline.push(entry);
  }
  flush();
  return timeline;
}
