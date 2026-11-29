import type { StoredUpload } from '../models/upload';

/** Onde os envios ficam guardados até chegarem ao Storage/Firestore. */
export interface UploadStore {
  /** `true` quando os dados sobrevivem a recarregar/fechar o app. */
  readonly durable: boolean;
  list(): Promise<StoredUpload[]>;
  put(upload: StoredUpload): Promise<void>;
  remove(id: string): Promise<void>;
}

const DB_NAME = 'nossa-mudanca-uploads';
const STORE = 'uploads';

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => {
      resolve(req.result);
    };
    req.onerror = () => {
      reject(req.error ?? new Error('IndexedDB'));
    };
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => {
      resolve();
    };
    tx.onerror = () => {
      reject(tx.error ?? new Error('IndexedDB'));
    };
    tx.onabort = () => {
      reject(tx.error ?? new Error('IndexedDB'));
    };
  });
}

function open(factory: IDBFactory): Promise<IDBDatabase> {
  const req = factory.open(DB_NAME, 1);
  req.onupgradeneeded = () => {
    if (!req.result.objectStoreNames.contains(STORE)) {
      req.result.createObjectStore(STORE, { keyPath: 'id' });
    }
  };
  return request(req);
}

/** Fila em IndexedDB: Blob + metadados, sobrevive a recarregar, fechar o app e ficar offline. */
export function createIndexedDbUploadStore(factory: IDBFactory = indexedDB): UploadStore {
  let db: Promise<IDBDatabase> | null = null;
  const database = () => (db ??= open(factory));
  return {
    durable: true,
    list: async () => {
      const tx = (await database()).transaction(STORE, 'readonly');
      const all = (await request(tx.objectStore(STORE).getAll())) as StoredUpload[];
      return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    },
    put: async (upload) => {
      const tx = (await database()).transaction(STORE, 'readwrite');
      tx.objectStore(STORE).put(upload);
      await done(tx);
    },
    remove: async (id) => {
      const tx = (await database()).transaction(STORE, 'readwrite');
      tx.objectStore(STORE).delete(id);
      await done(tx);
    },
  };
}

/** Sem IndexedDB (ex.: navegação privada antiga): só memória, perde ao fechar. */
export function createMemoryUploadStore(): UploadStore {
  const items = new Map<string, StoredUpload>();
  return {
    durable: false,
    list: () => Promise.resolve([...items.values()]),
    put: (upload) => {
      items.set(upload.id, upload);
      return Promise.resolve();
    },
    remove: (id) => {
      items.delete(id);
      return Promise.resolve();
    },
  };
}
