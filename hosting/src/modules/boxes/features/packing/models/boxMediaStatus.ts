export type BoxMediaStatus = 'processing' | 'processed' | null;

export function mediaStatusOf(
  photos: readonly Record<string, unknown>[],
  audios: readonly Record<string, unknown>[],
): BoxMediaStatus {
  const active = (doc: Record<string, unknown>) => !doc.deletedAt && doc.deleted !== true;
  const livePhotos = photos.filter(active);
  const liveAudios = audios.filter(active);
  if (
    livePhotos.some(
      (photo) =>
        typeof photo.description !== 'string' ||
        !photo.description ||
        typeof photo.extractedText !== 'string',
    )
  )
    return 'processing';
  if (
    liveAudios.some(
      (audio) =>
        typeof audio.transcript !== 'string' || (!audio.transcript && audio.transcribedBy !== 'ai'),
    )
  )
    return 'processing';
  return livePhotos.length || liveAudios.length ? 'processed' : null;
}
