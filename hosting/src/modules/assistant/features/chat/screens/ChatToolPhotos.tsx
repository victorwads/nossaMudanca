import { useEffect, useState } from 'react';
import { ChatPhotoGallery, type GalleryPhoto } from '@design/chat';
import { packingPaths } from '@/modules/boxes';
import { useTranslation } from '@/shared/i18n';
import { mediaOrigin, type ChatMediaRef, type ResolvedChatMedia } from '../models/chatMedia';

type Resolve = (path: string) => Promise<ResolvedChatMedia | null>;
interface Asset {
  src: string;
  description: string | null;
  ocr: string | null;
}
function usePhotoAssets(pathsKey: string, resolve: Resolve) {
  const [cache, setCache] = useState<{
    key: string;
    resolve: Resolve;
    values: Record<string, Asset | null>;
  }>();
  useEffect(() => {
    let alive = true;
    const urls: string[] = [];
    const paths = JSON.parse(pathsKey) as string[];
    for (const path of paths) {
      void resolve(path)
        .catch(() => null)
        .then((value) => {
          if (!alive) return;
          const asset = value
            ? {
                src: URL.createObjectURL(value.blob),
                description: value.text,
                ocr: value.extractedText ?? null,
              }
            : null;
          if (asset) urls.push(asset.src);
          setCache((old) => ({
            key: pathsKey,
            resolve,
            values: {
              ...(old?.key === pathsKey && old.resolve === resolve ? old.values : {}),
              [path]: asset,
            },
          }));
        });
    }
    return () => {
      alive = false;
      urls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [pathsKey, resolve]);
  return cache?.key === pathsKey && cache.resolve === resolve ? cache.values : undefined;
}
export function ChatToolPhotos({
  media,
  resolveMedia,
}: {
  media: readonly ChatMediaRef[];
  resolveMedia: Resolve;
}) {
  const { scoped: t } = useTranslation((i) => i.assistant.chat.media);
  const refs = media.filter((ref) => ref.kind === 'photo' && mediaOrigin(ref));
  const assets = usePhotoAssets(
    JSON.stringify([...new Set(refs.map((ref) => ref.path))]),
    resolveMedia,
  );
  const items = refs.flatMap((ref): GalleryPhoto[] => {
    const origin = mediaOrigin(ref);
    if (!origin) return [];
    const asset = assets?.[ref.path];
    return [
      {
        id: ref.path,
        src: asset?.src ?? null,
        loading: asset === undefined,
        caption: ref.caption ?? '',
        description: asset?.description ?? '',
        ocr: asset?.ocr ?? '',
        links: [
          { to: packingPaths.detail(origin.boxCode), label: `${t.openBox}: ${origin.boxCode}` },
          ...(origin.itemId
            ? [
                {
                  to: packingPaths.item(origin.boxCode, origin.itemId),
                  label: ref.itemName ? `${t.openItem}: ${ref.itemName}` : t.openItem,
                },
              ]
            : []),
        ],
      },
    ];
  });
  return <ChatPhotoGallery photos={items} labels={t.galleryLabels} />;
}
