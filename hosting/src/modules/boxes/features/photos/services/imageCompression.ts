import { fitWithin } from '../models/photo';

export interface CompressedImage {
  blob: Blob;
  width: number;
  height: number;
  contentType: 'image/jpeg';
}

export const PHOTO_MAX_SIDE = 1600;
export const PHOTO_QUALITY = 0.8;

/** Redimensiona (lado maior 1600 px) e converte para JPEG 0.8 no navegador antes do upload. */
export async function compressImage(
  file: Blob,
  maxSide = PHOTO_MAX_SIDE,
  quality = PHOTO_QUALITY,
): Promise<CompressedImage> {
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const size = fitWithin(bitmap.width, bitmap.height, maxSide);
  const canvas = document.createElement('canvas');
  canvas.width = size.width;
  canvas.height = size.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas indisponível.');
  context.drawImage(bitmap, 0, 0, size.width, size.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (result) resolve(result);
        else reject(new Error('Falha ao comprimir a imagem.'));
      },
      'image/jpeg',
      quality,
    );
  });
  return { blob, ...size, contentType: 'image/jpeg' };
}
