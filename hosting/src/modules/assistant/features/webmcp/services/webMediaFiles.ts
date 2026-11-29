import {
  deleteObject,
  getBytes,
  getDownloadURL,
  ref,
  uploadBytes,
  type FirebaseStorage,
} from 'firebase/storage';

/** Arquivos de mídia (fotos e áudios) no Storage, com as rules do usuário logado. */
export interface WebMediaFiles {
  upload(path: string, data: Uint8Array, contentType: string): Promise<void>;
  read(path: string): Promise<Uint8Array>;
  remove(path: string): Promise<void>;
  url(path: string): Promise<string>;
}

/** Cada upload tem caminho novo: o arquivo nunca muda e pode ficar em cache para sempre. */
const IMMUTABLE_CACHE_CONTROL = 'public, max-age=31536000, immutable';

export function createStorageMediaFiles(storage: FirebaseStorage): WebMediaFiles {
  return {
    upload: async (path, data, contentType) => {
      await uploadBytes(ref(storage, path), data, {
        contentType,
        cacheControl: IMMUTABLE_CACHE_CONTROL,
      });
    },
    read: async (path) => new Uint8Array(await getBytes(ref(storage, path))),
    remove: (path) => deleteObject(ref(storage, path)),
    url: (path) => getDownloadURL(ref(storage, path)),
  };
}
