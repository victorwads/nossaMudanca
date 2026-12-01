import { ChatReferences } from '@design/chat';

import type { ChatMediaRef, ResolvedChatMedia } from '../models/chatMedia';
import type { ChatPresentationItem } from '../models/chatPresentation';
import { ChatToolEntities } from './ChatToolEntities';
import { ChatToolMedia } from './ChatToolMedia';

type Group =
  | { kind: 'entity'; refs: ChatPresentationItem[] }
  | { kind: 'photo' | 'audio'; refs: ChatMediaRef[] };

export function ChatToolPresentation({
  label,
  items,
  resolveMedia,
  inline = false,
}: {
  inline?: boolean;
  label: string;
  items: readonly ChatPresentationItem[];
  resolveMedia: (path: string) => Promise<ResolvedChatMedia | null>;
}) {
  if (!inline)
    return (
      <ChatReferences label={label} count={items.length}>
        <ChatToolEntities items={items} prefix={label} />
      </ChatReferences>
    );
  // Keep the model’s selection order; adjacent cards of the same kind share one grid.
  const groups: Group[] = [];
  for (const item of items) {
    const group = groups.at(-1);
    if (item.kind === 'entity') {
      if (group?.kind === 'entity') group.refs.push(item);
      else groups.push({ kind: 'entity', refs: [item] });
    } else {
      if (group?.kind === item.ref.kind) group.refs.push(item.ref);
      else groups.push({ kind: item.ref.kind, refs: [item.ref] });
    }
  }
  return (
    <ChatReferences label={label} count={items.length} inline>
      {groups.map((group, i) =>
        group.kind === 'entity' ? (
          <ChatToolEntities key={i} items={group.refs} inline />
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
