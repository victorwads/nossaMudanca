import type { Conversation } from '../models/chatEntry';

const DB_NAME = 'nossa-mudanca-assistant';
const STORE = 'conversations';
const VERSION = 1;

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

/** Histórico do chat só no aparelho: uma conversa por usuário e mudança (chave uid__moveId). */
export function createChatHistoryStore(factory: IDBFactory = indexedDB) {
  let opening: Promise<IDBDatabase> | null = null;
  const open = () => {
    opening ??= new Promise<IDBDatabase>((resolve, reject) => {
      const req = factory.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE)) {
          req.result.createObjectStore(STORE, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => {
        resolve(req.result);
      };
      req.onerror = () => {
        opening = null;
        reject(req.error ?? new Error('IndexedDB'));
      };
    });
    return opening;
  };
  const store = async (mode: IDBTransactionMode) =>
    (await open()).transaction(STORE, mode).objectStore(STORE);

  return {
    async load(key: string): Promise<Conversation | null> {
      const value = (await request((await store('readonly')).get(key))) as Conversation | undefined;
      return value ?? null;
    },
    async save(conversation: Conversation): Promise<void> {
      // structuredClone falha com funções/proxies: grava uma cópia JSON.
      const plain = JSON.parse(JSON.stringify(conversation)) as Conversation;
      await request((await store('readwrite')).put(plain));
    },
    async remove(key: string): Promise<void> {
      await request((await store('readwrite')).delete(key));
    },
  };
}

export type ChatHistoryStore = ReturnType<typeof createChatHistoryStore>;
