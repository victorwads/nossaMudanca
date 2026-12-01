import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import { IDBFactory } from 'fake-indexeddb';
import { deleteApp, initializeApp } from 'firebase/app';
import {
  collection,
  connectFirestoreEmulator,
  deleteDoc,
  disableNetwork,
  doc,
  enableNetwork,
  getDoc,
  getDocs,
  getFirestore,
  serverTimestamp,
  setDoc,
  terminate,
  updateDoc,
  type Firestore,
} from 'firebase/firestore';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { emptyConversation, type ChatEntry } from '../models/chatEntry';
import type { ChatMessage } from '../models/chatProvider';
import { createChatHistoryStore } from './chatHistoryStore';
import { createConversationRepository, newTurnId } from './conversationRepository';
import type { ConversationSummary } from './conversationRecords';

const emulator = process.env.FIRESTORE_EMULATOR_HOST;
const projectId = 'nossamudanca';
const fixture = `chat_history_test_${crypto.randomUUID()}`;
const owner = `${fixture}_owner`;
const member = `${fixture}_member`;
const outsider = `${fixture}_outsider`;
const move = `${fixture}_move`;
const path = `users/${owner}/assistantMoves/${move}/conversations`;

// REST applies client rules to reads; the Node SDK may use the emulator bundle endpoint.
function ruleRequest(suffix: string, uid?: string) {
  const base = `http://${emulator ?? ''}/v1/projects/${projectId}/databases/(default)/documents`;
  const encode = (value: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(value)).toString('base64url');
  const token = uid
    ? `${encode({ alg: 'none', typ: 'JWT' })}.${encode({
        sub: uid,
        user_id: uid,
        aud: projectId,
        iss: `https://securetoken.google.com/${projectId}`,
        iat: 0,
        exp: 3600,
        firebase: { sign_in_provider: 'custom' },
      })}.`
    : null;
  return fetch(`${base}/${suffix}`, token ? { headers: { Authorization: `Bearer ${token}` } } : {});
}

function client(uid?: string) {
  const [host, port] = emulator?.split(':') ?? [];
  if (!host || !port) throw new Error('Set FIRESTORE_EMULATOR_HOST to run rules tests');
  const app = initializeApp({ projectId }, crypto.randomUUID());
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host, +port, uid ? { mockUserToken: { user_id: uid } } : {});
  return {
    db,
    close: async () => {
      await terminate(db);
      await deleteApp(app);
    },
  };
}

describe.skipIf(!emulator)('conversation repository and Firestore rules (emulator)', () => {
  const clients: ReturnType<typeof client>[] = [];
  const using = (uid?: string) => {
    const next = client(uid);
    clients.push(next);
    return next.db;
  };
  let db: Firestore;
  let repo: ReturnType<typeof createConversationRepository>;

  beforeAll(async () => {
    db = using(owner);
    repo = createConversationRepository(db, owner, move);
    await setDoc(doc(db, 'moves', move), {
      name: fixture,
      createdBy: owner,
      members: [owner, member],
      ...syncStamp(),
    });
  });
  afterAll(async () => {
    await Promise.all(clients.map((session) => session.close()));
  });

  const rows = () =>
    new Promise<ConversationSummary[]>((resolve, reject) => {
      const stop = repo.watchList((items, cached) => {
        if (cached) return;
        stop();
        resolve(items);
      }, reject);
    });
  const denied = { code: 'permission-denied' };

  it('saves independently named conversations and reopens full sorted history on another device', async () => {
    const id = repo.newId();
    const empty = repo.newId();
    const turn = newTurnId();
    const question = { id: 'user', kind: 'user', text: '  Onde    está a caixa? ' } as const;
    const result = '📦'.repeat(300_000);
    const entry: ChatEntry = {
      id: 'tool',
      kind: 'tool',
      callId: 'c1',
      name: 'boxes_search',
      args: { nested: [[1, 2]] },
      status: 'done',
      result,
    };
    const messages: ChatMessage[] = [
      { role: 'user', text: question.text },
      {
        role: 'tool',
        results: [{ id: 'c1', name: 'boxes_search', response: { nested: [[1, 2]], result } }],
      },
    ];
    await repo.writeRecords(id, turn, [question], [], {
      create: true,
      automaticTitle: 'Onde está a caixa?',
    });
    await repo.writeRecords(id, turn, [entry], messages, { entryOffset: 1 });
    await repo.create(empty);
    await repo.rename(id, '  Busca de caixas  ');
    expect((await rows()).find((item) => item.id === id)).toMatchObject({
      title: 'Busca de caixas',
      automaticTitle: 'Onde está a caixa?',
    });
    const reopened = createConversationRepository(using(owner), owner, move);
    expect(await reopened.load(id)).toMatchObject({ entries: [question, entry], messages });
    expect(await reopened.load(empty)).toMatchObject({ entries: [], messages: [] });
  }, 20000);

  it('denies private profile, usage, conversation metadata and records to another member and guests', async () => {
    const id = repo.newId();
    await repo.writeRecords(id, newTurnId(), [{ id: 'e', kind: 'user', text: 'private' }], [], {
      create: true,
    });
    await setDoc(doc(db, 'users', owner), { ai: { enabled: true }, ...syncStamp() });
    await setDoc(doc(db, 'users', owner, 'aiUsage', 'fixture'), { requests: 1, ...syncStamp() });
    const recordId = (await getDocs(collection(db, path, id, 'records'))).docs[0]!.id;
    for (const identity of [member, undefined, outsider]) {
      const deniedPaths = [
        `users/${owner}`,
        `users/${owner}/aiUsage/fixture`,
        path,
        `${path}/${id}`,
        `${path}/${id}/records/${recordId}`,
      ];
      for (const target of deniedPaths)
        expect(
          (await ruleRequest(target, identity)).status,
          `${target} as ${identity ?? 'guest'}`,
        ).toBe(403);
      await expect(
        updateDoc(doc(using(identity), path, id), { title: 'forged' }),
      ).rejects.toMatchObject(denied);
    }
    expect((await ruleRequest(`${path}/${id}/records/${recordId}`, owner)).status).toBe(200);
    const deniedDb = using(outsider);
    const deniedRepo = createConversationRepository(deniedDb, outsider, move);
    await expect(deniedRepo.create(id)).rejects.toMatchObject(denied);
  }, 20000);

  it('retains soft deleted records but denies reopening, editing, hard delete and resurrection', async () => {
    const id = repo.newId();
    await repo.writeRecords(id, newTurnId(), [{ id: 'e', kind: 'user', text: 'private' }], [], {
      create: true,
    });
    await repo.remove(id);
    expect(await repo.load(id)).toBeNull();
    expect((await rows()).some((item) => item.id === id)).toBe(false);
    expect((await getDoc(doc(db, path, id))).data()).toMatchObject({
      deletedBy: owner,
    });
    expect((await ruleRequest(`${path}/${id}/records`, owner)).status).toBe(403);
    await expect(repo.rename(id, 'resurrected')).rejects.toMatchObject(denied);
    await expect(
      updateDoc(doc(db, path, id), { deletedAt: null, updatedAt: serverTimestamp() }),
    ).rejects.toMatchObject(denied);
    await expect(deleteDoc(doc(db, path, id))).rejects.toMatchObject(denied);
  });

  it('preserves legacy histories until sync, migrates once and puts legacy records before continued turns', async () => {
    const legacy = createChatHistoryStore(new IDBFactory());
    const duplicate = createChatHistoryStore(new IDBFactory());
    const local = emptyConversation(owner, move, '2026-01-01T00:00:00.000Z');
    local.entries.push({ id: 'e1', kind: 'user', text: 'Onde estão as panelas?' });
    local.messages.push({ role: 'user', text: 'Onde estão as panelas?' });
    await legacy.save(local);
    await duplicate.save(local);
    await Promise.all([repo.migrate(legacy), repo.migrate(duplicate)]);
    expect(await legacy.load(local.key)).toBeNull();
    expect(await duplicate.load(local.key)).toBeNull();
    const migrated = (await rows()).filter((item) => item.id.startsWith('legacy_'));
    expect(migrated).toHaveLength(1);
    expect(migrated[0]).toMatchObject({
      automaticTitle: 'Onde estão as panelas?',
      updatedAt: local.updatedAt,
    });
    const { id } = migrated[0]!;
    const newEntry = { id: 'e2', kind: 'user', text: 'E os talheres?' } as const;
    await repo.writeRecords(id, newTurnId(), [newEntry], [{ role: 'user', text: newEntry.text }]);
    expect(await repo.load(id)).toMatchObject({ entries: [...local.entries, newEntry] });
  }, 20000);

  it('queues an offline first message and syncs it when reconnected', async () => {
    const id = repo.newId();
    await disableNetwork(db);
    const entry = { id: 'e', kind: 'user', text: 'Quais caixas estão abertas?' } as const;
    const pending = repo.writeRecords(id, newTurnId(), [entry], [], {
      create: true,
      automaticTitle: entry.text,
    });
    try {
      expect(await repo.load(id)).toMatchObject({ entries: [entry] });
    } finally {
      await enableNetwork(db);
      await pending;
    }
    expect(await createConversationRepository(using(owner), owner, move).load(id)).toMatchObject({
      entries: [entry],
    });
  });
});
