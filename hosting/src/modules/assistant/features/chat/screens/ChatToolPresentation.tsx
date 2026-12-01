import { ChatReferences } from '@design/chat';
import { Stack } from '@design/containers';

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
  // Keep the visual and spoken evidence together, ahead of navigation links.
  const entities = items.filter((item) => item.kind === 'entity');
  const media = items.flatMap((item) => (item.kind === 'media' ? [item.ref] : []));
  const photos = media.filter((ref) => ref.kind === 'photo');
  const audios = media.filter((ref) => ref.kind === 'audio');
  return (
    <ChatReferences label={label} count={items.length} inline>
      {(photos.length > 0 || audios.length > 0) && (
        <Stack gap={1}>
          {photos.length > 0 && <ChatToolPhotos media={photos} resolveMedia={resolveMedia} />}
          {audios.length > 0 && (
            <ChatToolMedia media={audios} featured layout="audio" resolveMedia={resolveMedia} />
          )}
        </Stack>
      )}
      {entities.length > 0 && <ChatToolEntities items={entities} inline />}
    </ChatReferences>
  );
}
