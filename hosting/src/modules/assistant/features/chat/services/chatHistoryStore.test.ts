import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { emptyConversation } from '../models/chatEntry';
import { createChatHistoryStore } from './chatHistoryStore';

describe('chatHistoryStore', () => {
  it('guarda, lê e apaga a conversa por usuário e mudança', async () => {
    const store = createChatHistoryStore(new IDBFactory());
    const conversation = {
      ...emptyConversation('u1', 'm1', '2026-01-01T00:00:00.000Z'),
      entries: [{ id: 'e1', kind: 'user' as const, text: 'oi' }],
      messages: [{ role: 'user' as const, text: 'oi' }],
    };
    expect(await store.load('u1__m1')).toBeNull();
    await store.save(conversation);
    expect(await store.load('u1__m1')).toEqual(conversation);
    expect(await store.load('u1__m2')).toBeNull();
    await store.remove('u1__m1');
    expect(await store.load('u1__m1')).toBeNull();
  });
});
