import { useEffect, useState } from 'react';

interface MediaItem {
  id: string;
  loadBlob: () => Promise<Blob>;
}

/** URLs locais pertencem à vista; nunca grave blob: ou o token no estado persistido. */
export function useMediaUrls(items: readonly MediaItem[], scope: unknown) {
  const [result, setResult] = useState<{ scope: unknown; urls: Record<string, string> }>();
  useEffect(() => {
    let active = true;
    const urls = new Map<string, string>();
    for (const item of items) {
      void item
        .loadBlob()
        .then((blob) => {
          if (!active) return;
          const url = URL.createObjectURL(blob);
          urls.set(item.id, url);
          setResult((prev) => ({
            scope,
            urls: { ...(prev && prev.scope === scope ? prev.urls : {}), [item.id]: url },
          }));
        })
        .catch(() => undefined);
    }
    return () => {
      active = false;
      for (const url of urls.values()) URL.revokeObjectURL(url);
    };
  }, [items, scope]);
  return result?.scope === scope ? result?.urls : undefined;
}
