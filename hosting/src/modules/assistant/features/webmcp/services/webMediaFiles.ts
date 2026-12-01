import { deleteObject, ref, uploadBytes, type FirebaseStorage } from 'firebase/storage';
import type { Firestore } from 'firebase/firestore';
import {
  createFirebaseMedia,
  MEDIA_UPLOAD_CACHE_CONTROL,
  type MediaDownloadFields,
} from '@/shared/media/firebaseMedia';

/** Web tool adapter. External WebMCP consumers still receive a conventional download URL. */
export function createStorageMediaFiles(
  storage: FirebaseStorage,
  db: Firestore,
  options?: Parameters<typeof createFirebaseMedia>[2],
) {
  const media = createFirebaseMedia(storage, db, options);
  return {
    ...media,
    async upload(
      path: string,
      data: Uint8Array,
      contentType: string,
    ): Promise<MediaDownloadFields> {
      const blob = new Blob([new Uint8Array(data)], { type: contentType });
      const { metadata } = await uploadBytes(ref(storage, path), blob, {
        contentType,
        cacheControl: MEDIA_UPLOAD_CACHE_CONTROL,
      });
      await media.seed(path, metadata.generation, blob);
      return media.uploaded(path, metadata.generation).catch(() => ({}));
    },
    remove: (path: string) => deleteObject(ref(storage, path)).finally(() => media.forget(path)),
  };
}

export type WebMediaFiles = ReturnType<typeof createStorageMediaFiles>;
