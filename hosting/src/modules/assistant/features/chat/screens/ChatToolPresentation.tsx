import { ChatReferences } from '@design/chat';
import type { ChatEntityRef } from '../models/chatEntity';
import type { ChatMediaRef, ResolvedChatMedia } from '../models/chatMedia';
import type { ChatPresentationItem } from '../models/chatPresentation';
import { ChatToolEntities } from './ChatToolEntities';
import { ChatToolMedia } from './ChatToolMedia';

type Group =
  { kind: 'entity'; refs: ChatEntityRef[] } | { kind: 'photo' | 'audio'; refs: ChatMediaRef[] };

export function ChatToolPresentation({
  label,
  items,
  resolveMedia,
}: {
  label: string;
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
      if (group?.kind === item.ref.kind) group.refs.push(item.ref);
      else groups.push({ kind: item.ref.kind, refs: [item.ref] });
    }
  }
  return (
    <ChatReferences label={label} count={items.length}>
      {groups.map((group, i) =>
        group.kind === 'entity' ? (
          <ChatToolEntities key={i} entities={group.refs} />
        ) : (
          <ChatToolMedia
            key={i}
            media={group.refs}
            featured
            layout={group.kind}
            resolveMedia={resolveMedia}
          />
        ),
      )}
    </ChatReferences>
  );
}
