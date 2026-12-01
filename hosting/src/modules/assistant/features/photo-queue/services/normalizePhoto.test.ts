import { afterEach, expect, it, vi } from 'vitest';
import { normalizePhoto } from './normalizePhoto';

afterEach(() => vi.unstubAllGlobals());

it('decodes with EXIF orientation and always sends a fresh bounded JPEG', async () => {
  const image = { width: 3024, height: 4032, close: vi.fn() };
  const bitmap = vi.fn().mockResolvedValue(image);
  const context = { fillRect: vi.fn(), drawImage: vi.fn() };
  const jpeg = new Blob(['normalized'], { type: 'image/jpeg' });
  const convertToBlob = vi.fn().mockResolvedValue(jpeg);
  const canvas = vi.fn(function (width: number, height: number) {
    return { width, height, getContext: () => context, convertToBlob };
  });
  vi.stubGlobal('createImageBitmap', bitmap);
  vi.stubGlobal('OffscreenCanvas', canvas);
  const original = new Blob(['original'], { type: 'image/jpeg' });
  expect(await normalizePhoto(original, new AbortController().signal)).toBe(jpeg);
  expect(bitmap).toHaveBeenCalledWith(original, { imageOrientation: 'from-image' });
  expect(canvas).toHaveBeenCalledWith(960, 1280);
  expect(context.drawImage).toHaveBeenCalledWith(image, 0, 0, 960, 1280);
  expect(convertToBlob).toHaveBeenCalledWith({ type: 'image/jpeg', quality: 0.85 });
  expect(image.close).toHaveBeenCalledOnce();
});

it('preserves the native exception for an invalid non-HEIC file', async () => {
  const error = new DOMException('The source image could not be decoded', 'InvalidStateError');
  vi.stubGlobal('createImageBitmap', vi.fn().mockRejectedValue(error));
  await expect(normalizePhoto(new Blob(['bad JPEG']), new AbortController().signal)).rejects.toBe(
    error,
  );
});
