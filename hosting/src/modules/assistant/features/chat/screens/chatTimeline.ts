import type { ChatEntry } from '../models/chatEntry';
import { presentationOf, type ChatPresentationItem } from '../models/chatPresentation';

type TimelineEntry = ChatEntry | { id: string; kind: 'references'; items: ChatPresentationItem[] };

/** Put the selected references after the next reply in the same turn, without reordering
 * tool activity or persisting a different history. Unanswered selections remain reachable. */
export function chatTimeline(entries: readonly ChatEntry[]): TimelineEntry[] {
  const timeline: TimelineEntry[] = [];
  let references: Extract<TimelineEntry, { kind: 'references' }> | undefined;
  const flush = () => {
    if (references) timeline.push(references);
    references = undefined;
  };
  for (const entry of entries) {
    if (entry.kind === 'tool') {
      const items = presentationOf(entry);
      if (items.length) {
        references ??= { id: entry.id, kind: 'references', items: [] };
        references.items.push(...items);
        continue;
      }
    }
    if (entry.kind === 'user' || entry.kind === 'error') flush();
    timeline.push(entry);
    if (entry.kind === 'assistant') flush();
  }
  flush();
  return timeline;
}
