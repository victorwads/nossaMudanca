import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { deleteApp, initializeApp } from 'firebase/app';
import { connectFirestoreEmulator, doc, getFirestore, setDoc, terminate } from 'firebase/firestore';
import { expect, it } from 'vitest';
import { syncStamp } from '@/shared/config/firestoreLocalFirst';
import { createWebAppTools } from '../../webmcp/services/webAppTools';
import type { WebMediaFiles } from '../../webmcp/services/webMediaFiles';
import { runChatTurn } from '../models/chatTurn';
import { ASSISTANT_SYSTEM } from '../models/systemPrompt';
import { createChatTools } from './chatTools';
import { createOpenAiChatProvider } from './openAiChatProvider';

const endpoint = process.env.FIRESTORE_EMULATOR_HOST;

/** Opt-in: a handful of paid Flex calls, only with synthetic data in a local move. */
it.skipIf(!endpoint || process.env.REVIEW_LUNA_LIVE !== '1')(
  'revisa duas caixas com Luna Flex em conversa nova',
  async () => {
    const apiKey = (
      await readFile(join(homedir(), '.config/nossamudanca/openai-test-key'), 'utf8')
    ).trim();
    if (!apiKey) throw new Error('Chave de teste ausente');
    const [host, port] = endpoint?.split(':') ?? [];
    if (host !== '127.0.0.1' || !port) throw new Error('Este teste exige um emulador local');
    const uid = `luna-review-${crypto.randomUUID()}`;
    const app = initializeApp({ projectId: 'nossamudanca', apiKey: 'test' }, uid);
    const db = getFirestore(app);
    connectFirestoreEmulator(db, host, Number(port), { mockUserToken: { user_id: uid } });
    try {
      const ctx = { uid };
      const port = createWebAppTools({ db, files: {} as WebMediaFiles });
      const move = await port.upsertMove(ctx, { name: 'Teste sintético de revisão' });
      const fixtures = [
        {
          name: 'Louça',
          text: 'Há exatamente três canecas na caixa.',
          item: /caneca/i,
          quantity: 3,
        },
        {
          name: 'Ferramentas',
          text: 'Há exatamente dois martelos na caixa.',
          item: /martelo/i,
          quantity: 2,
        },
      ];
      const boxes = [];
      for (const fixture of fixtures) {
        const box = await port.createBox(ctx, { moveId: move.id, name: fixture.name });
        const audio = doc(db, 'moves', move.id, 'boxes', box.code, 'audios', 'a1');
        await setDoc(audio, { transcript: fixture.text, transcribedBy: 'user', ...syncStamp() });
        const { updateDoc } = await import('firebase/firestore');
        await updateDoc(audio.parent.parent ?? doc(db, 'moves', move.id, 'boxes', box.code), {
          audioCount: 1,
          ...syncStamp(),
        });
        boxes.push({ ...fixture, code: box.code });
      }
      const real = createOpenAiChatProvider({ apiKey, tier: 'flex' }, `review-luna:${uid}`);
      let calls = 0;
      const events: string[] = [];
      const messages = await runChatTurn({
        providers: [
          {
            ...real,
            send(request) {
              if (++calls > 7) throw new Error('Orçamento de chamadas excedido');
              return real.send(request);
            },
          },
        ],
        system: ASSISTANT_SYSTEM,
        messages: [{ role: 'user', text: 'revise as caixas' }],
        tools: createChatTools(port, ctx, move.id),
        optimizeContext: true,
        confirm: () => Promise.resolve(false),
        onEvent: (event) => {
          if (event.type === 'tool-end') events.push(`${event.call.name}:${event.status}`);
        },
      });
      expect(events.filter((event) => event === 'boxes_mark_reviewed:done')).toHaveLength(2);
      expect(messages.at(-1)?.role).toBe('assistant');
      for (const box of boxes) {
        const after = await port.getBox(ctx, { moveId: move.id, boxCode: box.code });
        expect(after.aiReview?.status).toBe('validated');
        expect(after.items).toHaveLength(1);
        expect(after.items[0]?.name).toMatch(box.item);
        expect(after.items[0]?.quantity).toBe(box.quantity);
      }
      process.stdout.write(`${real.model} Flex: ${calls} calls; ${events.join(', ')}
`);
    } finally {
      await terminate(db);
      await deleteApp(app);
    }
  },
  240_000,
);
