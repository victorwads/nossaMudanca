import {
  readLocalCollection,
  readLocalDocument,
  watchLocalCollection,
  syncStamp,
} from '@/shared/config/firestoreLocalFirst';
import {
  collection,
  doc,
  runTransaction,
  serverTimestamp,
  Timestamp,
  updateDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import { conversationKey, type ChatEntry, type Conversation } from '../models/chatEntry';
import type { ChatMessage } from '../models/chatProvider';
import type { ChatHistoryStore } from './chatHistoryStore';
import {
  firstQuestionTitle,
  formatConversationTitle,
  fragmentKey,
  fragmentRecord,
  restoreRecords,
  type ConversationFragment,
  type ConversationSummary,
} from './conversationRecords';

interface Metadata {
  title: string | null;
  automaticTitle: string | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  deletedAt: Timestamp | null;
  importing: boolean;
}

// IDs distintos por turno permitem acrescentar em mais de uma aba sem regravar o histórico.
export const newTurnId = () => `${String(Date.now()).padStart(13, '0')}_${crypto.randomUUID()}`;
export const isConversationId = (id: string) => /^[a-zA-Z0-9_-]{1,100}$/.test(id);

function timestamp(value: string) {
  const millis = Date.parse(value);
  return Timestamp.fromMillis(Number.isFinite(millis) ? millis : Date.now());
}

export function createConversationRepository(db: Firestore, uid: string, moveId: string) {
  const conversations = collection(db, 'users', uid, 'assistantMoves', moveId, 'conversations');
  const ref = (id: string) => doc(conversations, id);
  const records = (id: string) => collection(ref(id), 'records');
  const newId = () => doc(conversations).id;

  function watchList(
    onList: (items: ConversationSummary[], cached: boolean, pending: boolean) => void,
    onError: (error: unknown) => void,
  ) {
    return watchLocalCollection(
      conversations,
      conversations.path,
      (snapshot) => {
        onList(
          snapshot.docs
            .flatMap((item) => {
              const data = item.data({ serverTimestamps: 'estimate' }) as Metadata;
              return data.importing || data.deletedAt
                ? []
                : [
                    {
                      id: item.id,
                      title: data.title,
                      automaticTitle: data.automaticTitle,
                      createdAt: data.createdAt.toDate().toISOString(),
                      updatedAt: data.updatedAt.toDate().toISOString(),
                    },
                  ];
            })
            .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id)),
          snapshot.metadata.fromCache,
          snapshot.metadata.hasPendingWrites,
        );
      },
      onError,
      uid,
    );
  }

  async function load(id: string): Promise<Conversation | null> {
    if (!isConversationId(id)) return null;
    const metadata = await readLocalDocument(ref(id), uid);
    const data = metadata?.data({ serverTimestamps: 'estimate' }) as Metadata | undefined;
    if (!data || data.deletedAt || data.importing) return null;
    const items = await readLocalCollection(records(id), records(id).path, { owner: uid });
    return {
      key: id,
      uid,
      moveId,
      ...restoreRecords(items.docs.map((item) => item.data() as ConversationFragment)),
      updatedAt: data.updatedAt.toDate().toISOString(),
    };
  }

  // Os lotes entram na fila persistente do SDK sem aguardar a rede. A promessa só confirma
  // quando o servidor gravar: use-a para reportar rejeições e concluir a migração legada.
  function writeRecords(
    id: string,
    turn: string,
    entries: readonly ChatEntry[],
    messages: readonly ChatMessage[],
    options: {
      create?: boolean;
      title?: string;
      automaticTitle?: string | null;
      entryOffset?: number;
      messageOffset?: number;
      importing?: boolean;
    } = {},
  ): Promise<void> {
    const fragments = [
      ...entries.flatMap((entry, index) =>
        fragmentRecord(turn, 'entry', (options.entryOffset ?? 0) + index, entry),
      ),
      ...messages.flatMap((message, index) =>
        fragmentRecord(turn, 'message', (options.messageOffset ?? 0) + index, message),
      ),
    ];
    const writes: Promise<void>[] = [];
    let batch = writeBatch(db);
    if (options.create) {
      batch.set(ref(id), {
        title: options.title ? formatConversationTitle(options.title) : null,
        automaticTitle: options.automaticTitle ?? null,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        ...syncStamp(),
        deletedAt: null,
        importing: false,
      });
    } else if (!options.importing) {
      batch.update(ref(id), {
        updatedAt: serverTimestamp(),
        ...syncStamp(),
        ...(options.automaticTitle ? { automaticTitle: options.automaticTitle } : {}),
      });
    }
    for (const [index, fragment] of fragments.entries()) {
      // 20 × ~288 KiB de payload no pior caso: abaixo do limite de 10 MiB por commit.
      if (index > 0 && index % 20 === 0) {
        writes.push(batch.commit());
        batch = writeBatch(db);
      }
      batch.set(doc(records(id), fragmentKey(fragment)), {
        ...fragment,
        updatedAt: serverTimestamp(),
        ...syncStamp(),
      });
    }
    writes.push(batch.commit());
    return Promise.all(writes).then(() => undefined);
  }

  async function migrate(legacy: ChatHistoryStore) {
    const key = conversationKey(uid, moveId);
    const local = await legacy.load(key);
    if (local?.uid !== uid || local.moveId !== moveId || local.key !== key) return;
    if (!local.entries.length && !local.messages.length) return;
    // Uma cópia por snapshot legado: abas que o compartilham convergem, e aparelhos
    // com históricos diferentes não descartam o histórico um do outro.
    const hash = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(JSON.stringify(local)),
    );
    const id = `legacy_${Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
    const importing = await runTransaction(db, async (transaction) => {
      const current = await transaction.get(ref(id));
      if (current.exists()) return current.data().importing === true && !current.data().deletedAt;
      const firstEntry = local.entries[0]?.id.match(/^e([a-z0-9]{8})/i)?.[1];
      const fallback = timestamp(local.updatedAt);
      transaction.set(ref(id), {
        title: null,
        automaticTitle: firstQuestionTitle(local.entries),
        createdAt: firstEntry ? Timestamp.fromMillis(parseInt(firstEntry, 36)) : fallback,
        updatedAt: fallback,
        ...syncStamp(),
        deletedAt: null,
        importing: true,
      });
      return true;
    });
    if (importing) {
      await writeRecords(id, '0000000000000_legacy', local.entries, local.messages, {
        importing: true,
      });
      await runTransaction(db, async (transaction) => {
        const current = await transaction.get(ref(id));
        if (current.data()?.importing === true)
          transaction.update(ref(id), { importing: false, ...syncStamp() });
      });
    }
    // Só limpa IndexedDB depois de todas as gravações confirmadas pelo backend.
    await legacy.remove(key);
  }

  return {
    newId,
    watchList,
    load,
    writeRecords,
    migrate,
    create: (id: string) => writeRecords(id, newTurnId(), [], [], { create: true }),
    rename: (id: string, title: string) =>
      updateDoc(ref(id), {
        title: formatConversationTitle(title),
        updatedAt: serverTimestamp(),
        ...syncStamp(),
      }),
    remove: (id: string) =>
      updateDoc(ref(id), {
        deleted: true,
        deletedAt: serverTimestamp(),
        deletedBy: uid,
        updatedAt: serverTimestamp(),
        ...syncStamp(),
      }),
  };
}

export type ConversationRepository = ReturnType<typeof createConversationRepository>;
