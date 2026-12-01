import { ChatReferences } from '@design/chat';

import type { ResolvedChatMedia } from '../models/chatMedia';
import type { ChatPresentationItem } from '../models/chatPresentation';
import { ChatToolEntities } from './ChatToolEntities';
import { ChatToolMedia } from './ChatToolMedia';
import { ChatToolPhotos } from './ChatToolPhotos';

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
  // One strip of links, one gallery, then recordings. Preserve selection order within each.
  const entities = items.filter((item) => item.kind === 'entity');
  const media = items.flatMap((item) => (item.kind === 'media' ? [item.ref] : []));
  const photos = media.filter((ref) => ref.kind === 'photo');
  const audios = media.filter((ref) => ref.kind === 'audio');
  return (
    <ChatReferences label={label} count={items.length} inline>
      {!!entities.length && <ChatToolEntities items={entities} inline />}
      {!!photos.length && <ChatToolPhotos media={photos} resolveMedia={resolveMedia} />}
      {!!audios.length && (
        <ChatToolMedia media={audios} featured layout="audio" resolveMedia={resolveMedia} />
      )}
    </ChatReferences>
  );
}
