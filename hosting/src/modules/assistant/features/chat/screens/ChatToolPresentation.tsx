import type { ChatEntityRef } from '../models/chatEntity';
import type { ChatMediaRef, ResolvedChatMedia } from '../models/chatMedia';
import type { ChatPresentationItem } from '../models/chatPresentation';
import { ChatToolEntities } from './ChatToolEntities';
import { ChatToolMedia } from './ChatToolMedia';

type Group = { kind: 'entity'; refs: ChatEntityRef[] } | { kind: 'media'; refs: ChatMediaRef[] };

export function ChatToolPresentation({
  items,
  resolveMedia,
}: {
  items: readonly ChatPresentationItem[];
  resolveMedia: (path: string) => Promise<ResolvedChatMedia | null>;
}) {
  // Keep the model’s selection order; adjacent cards of the same kind share one grid.
  const groups: Group[] = [];
  for (const item of items) {
    const group = groups.at(-1);
    if (item.kind === 'entity') {
      if (group?.kind === 'entity') group.refs.push(item.ref);
      else groups.push({ kind: 'entity', refs: [item.ref] });
    } else {
      if (group?.kind === 'media') group.refs.push(item.ref);
      else groups.push({ kind: 'media', refs: [item.ref] });
    }
  }
  return groups.map((group, i) =>
    group.kind === 'media' ? (
      <ChatToolMedia key={i} media={group.refs} featured resolveMedia={resolveMedia} />
    ) : (
      <ChatToolEntities key={i} entities={group.refs} />
    ),
  );
}
