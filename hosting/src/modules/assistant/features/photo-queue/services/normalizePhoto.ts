const MAX_PHOTO_SIDE = 1280;

async function decodePhoto(blob: Blob) {
  try {
    return await createImageBitmap(blob, { imageOrientation: 'from-image' });
  } catch (nativeError) {
    // HEIC is an ISO BMFF container; avoid loading libheif for broken JPEGs/PNGs.
    const header = new TextDecoder().decode(await blob.slice(4, 12).arrayBuffer());
    if (!header.startsWith('ftyp')) throw nativeError;
    const { heicTo, isHeic } = await import('heic-to/csp');
    if (!(await isHeic(new File([blob], 'photo', { type: blob.type })))) throw nativeError;
    return heicTo({ blob, type: 'bitmap' });
  }
}

/** Apply the file orientation, preserve aspect ratio and strip metadata before inference. */
export async function normalizePhoto(
  blob: Blob,
  signal: AbortSignal,
  maxSide = MAX_PHOTO_SIDE,
): Promise<Blob> {
  signal.throwIfAborted();
  const image = await decodePhoto(blob);
  try {
    signal.throwIfAborted();
    const ratio = Math.min(1, maxSide / Math.max(image.width, image.height));
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(image.width * ratio)),
      Math.max(1, Math.round(image.height * ratio)),
    );
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) throw new Error('Cannot create a 2D canvas for photo normalization');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const normalized = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.85 });
    signal.throwIfAborted();
    return normalized;
  } finally {
    image.close();
  }
}
