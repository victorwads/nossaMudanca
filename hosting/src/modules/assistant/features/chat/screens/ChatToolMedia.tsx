import { ChatMediaCard, ChatMediaList } from '@design/chat';
import { useEffect, useState } from 'react';
import { packingPaths } from '@/modules/boxes';
import { useTranslation } from '@/shared/i18n';
import { mediaOrigin, type ChatMediaRef, type ResolvedChatMedia } from '../models/chatMedia';

type ResolveMedia = (path: string) => Promise<ResolvedChatMedia | null>;

export function ChatToolMedia({
  media,
  featured,
  layout,
  resolveMedia,
}: {
  media: readonly ChatMediaRef[];
  featured: boolean;
  layout: 'photo' | 'audio';
  resolveMedia: ResolveMedia;
}) {
  return (
    <ChatMediaList layout={layout}>
      {media.map((ref, i) => (
        <ChatMediaPreview
          key={`${ref.path}:${i}`}
          media={ref}
          featured={featured}
          resolveMedia={resolveMedia}
        />
      ))}
    </ChatMediaList>
  );
}

function ChatMediaPreview({
  media,
  featured,
  resolveMedia,
}: {
  media: ChatMediaRef;
  featured: boolean;
  resolveMedia: ResolveMedia;
}) {
  const { scoped: t } = useTranslation((i18n) => i18n.assistant.chat.media);
  const [loaded, setLoaded] = useState<{
    resolver: ResolveMedia;
    value: { url: string; text: string | null } | null;
  }>();
  const path = media.path;
  useEffect(() => {
    let canceled = false;
    let url: string | undefined;
    void resolveMedia(path).then((value) => {
      if (canceled) return;
      url = value ? URL.createObjectURL(value.blob) : undefined;
      setLoaded({ resolver: resolveMedia, value: value && url ? { url, text: value.text } : null });
    });
    return () => {
      canceled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [resolveMedia, path]);
  const origin = mediaOrigin(media);
  if (!origin) return null;
  const { boxCode, itemId } = origin;
  const current = loaded?.resolver === resolveMedia ? loaded : undefined;
  const box = media.boxName ? `${boxCode} · ${media.boxName}` : boxCode;
  const item = itemId ? (media.itemName ?? t.item) : null;
  const itemPath = itemId ? packingPaths.item(boxCode, itemId) : null;
  const boxPath = packingPaths.detail(boxCode);
  return (
    <ChatMediaCard
      kind={media.kind}
      label={t[media.kind]}
      origin={item ? `${box} · ${item}` : box}
      sourcePath={
        itemPath ?? packingPaths.tab(boxCode, media.kind === 'audio' ? 'audios' : 'fotos')
      }
      src={current?.value?.url ?? null}
      caption={media.caption}
      text={
        current?.value?.text ??
        media.excerpt ??
        (current?.value && media.kind === 'audio' ? t.noTranscript : undefined)
      }
      notice={current ? t.unavailable : t.loading}
      transcriptLabel={t.transcript}
      featured={featured}
      links={[
        { to: boxPath, label: box },
        ...(itemPath && item ? [{ to: itemPath, label: item }] : []),
      ]}
    />
  );
}
