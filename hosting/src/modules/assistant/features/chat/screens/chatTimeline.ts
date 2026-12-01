import { BOX_CODE_PATTERN } from '@nossa-mudanca/app-tools';
import type { ChatEntry } from '../models/chatEntry';
import {
  PRESENTATION_TOOL,
  presentationOf,
  type ChatPresentationItem,
} from '../models/chatPresentation';

type Reply = Extract<ChatEntry, { kind: 'assistant' }> & {
  highlight?: { before: string; after: string; items: ChatPresentationItem[] };
};
type ToolEntry = Extract<ChatEntry, { kind: 'tool' }>;
type TimelineEntry =
  | Exclude<ChatEntry, { kind: 'assistant' }>
  | { kind: 'tool-group'; id: string; actions: ToolEntry[]; boxes: number }
  | Reply
  | { id: string; kind: 'references'; items: ChatPresentationItem[] };

/** Keep selections within one turn. The stored call arguments also work on history replay. */
export function chatTimeline(entries: readonly ChatEntry[]): TimelineEntry[] {
  const timeline: TimelineEntry[] = [];
  let pending: { id: string; inline: boolean; items: readonly ChatPresentationItem[] }[] = [];
  let completed: ToolEntry[] = [];
  const flushActions = () => {
    const first = completed[0];
    if (!first) return;
    const boxes = new Set<string>();
    for (const entry of completed) {
      if (entry.status !== 'done' || entry.name !== 'boxes_search' || !entry.result) continue;
      try {
        const payload = JSON.parse(entry.result) as { result?: { hits?: { boxCode?: unknown }[] } };
        for (const hit of payload.result?.hits ?? []) {
          if (typeof hit.boxCode === 'string' && BOX_CODE_PATTERN.test(hit.boxCode))
            boxes.add(hit.boxCode);
        }
      } catch {
        /* Older entries may be truncated. */
      }
    }
    timeline.push(
      completed.length === 1
        ? first
        : { kind: 'tool-group', id: first.id, actions: completed, boxes: boxes.size },
    );
    completed = [];
  };
  const flush = (reply?: Reply) => {
    flushActions();
    const links = reply ? pending.filter((p) => !p.inline) : pending;
    const first = links[0];
    if (first)
      timeline.push({
        id: `references-${first.id}`,
        kind: 'references',
        items: links.flatMap((p) => p.items),
      });
    const inline = reply ? pending.filter((p) => p.inline).flatMap((p) => p.items) : [];
    if (reply && inline.length) {
      const split = /\n\s*\n/.exec(reply.text);
      const before = split ? reply.text.slice(0, split.index) : reply.text;
      const after = split ? reply.text.slice(split.index + split[0].length) : '';
      timeline.push({ ...reply, highlight: { before, after, items: inline } });
    } else if (reply) timeline.push(reply);
    pending = [];
  };
  for (const entry of entries) {
    if (entry.kind === 'tool') {
      const items = presentationOf(entry);
      if (items.length) {
        pending.push({
          id: entry.id,
          inline: entry.name === PRESENTATION_TOOL && entry.args.display !== 'references',
          items,
        });
      }
    }
    if (entry.kind === 'tool') {
      if (entry.status === 'awaiting' || entry.status === 'running') {
        flushActions();
        timeline.push(entry);
      } else completed.push(entry);
      continue;
    }
    if (entry.kind === 'assistant') {
      flush(entry);
      continue;
    }
    flush();
    timeline.push(entry);
  }
  flush();
  return timeline;
}
