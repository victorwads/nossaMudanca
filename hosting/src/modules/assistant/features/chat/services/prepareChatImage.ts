import { base64ToBytes, bytesToBase64 } from '../../webmcp/models/base64';
import { normalizePhoto } from '../../photo-queue/services/normalizePhoto';
import type { ChatInlineImage } from '../models/chatProvider';

export async function prepareChatImage(
  image: ChatInlineImage,
  signal = new AbortController().signal,
): Promise<ChatInlineImage> {
  const data = base64ToBytes(image.data);
  if (!data) throw new TypeError('Invalid image');
  const photo = await normalizePhoto(
    new Blob([new Uint8Array(data)], { type: image.mimeType }),
    signal,
    768,
  );
  return { mimeType: photo.type, data: bytesToBase64(new Uint8Array(await photo.arrayBuffer())) };
}
