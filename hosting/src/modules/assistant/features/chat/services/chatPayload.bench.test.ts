import { expect, it } from 'vitest';
import { createChatTools } from './chatTools';
import { toGeminiSchema } from '../models/geminiSchema';
import { toGeminiContents } from './firebaseAiChatProvider';
import { ASSISTANT_SYSTEM, chatRequestContext } from '../models/systemPrompt';
import { jsonBytes } from '../models/chatContext';
import { createChatToolCatalog } from '../models/chatToolCatalog';
import type { ChatMessage } from '../models/chatProvider';

const tools = createChatTools(
  {} as Parameters<typeof createChatTools>[0],
  { uid: 'test' },
  'move-test',
);
const history: ChatMessage[] = Array.from({ length: 12 }, (_, index): ChatMessage[] => [
  { role: 'user', text: `O que foi guardado na caixa ${index + 1}?` },
  {
    role: 'assistant',
    text: 'A caixa tem pratos, uma coleção de livros e material de escritório. Confira a lista para mais detalhes.',
    toolCalls: [],
  },
]).flat();
const question: ChatMessage = { role: 'user', text: 'O que tem de ferramenta nas caixas?' };
const calls: ChatMessage[] = [
  {
    role: 'assistant',
    text: '',
    toolCalls: [{ id: 'call-test', name: 'boxes_search', args: { query: 'ferramenta' } }],
  },
  {
    role: 'tool',
    results: [
      {
        id: 'call-test',
        name: 'boxes_search',
        response: {
          result: {
            hits: Array.from({ length: 50 }, (_, index) => ({
              boxCode: `CX-${String(index + 1).padStart(3, '0')}`,
              source: 'photo_description',
              path: `moves/example/boxes/CX-001/photos/p${index}`,
              snippet:
                'Caixa de ferramentas com chaves, um alicate, kit de brocas e fita métrica na prateleira.',
              score: 0.8,
            })),
          },
        },
      },
    ],
  },
];
it('bounds model requests for a search with 12 earlier turns and 50 hits', () => {
  const messages = [...history, question];
  const catalog = createChatToolCatalog(tools, [...history, question]);
  const declarations = catalog.declarations().map(({ name, description, parameters }) => ({
    name,
    description,
    parameters: toGeminiSchema(parameters),
  }));
  const result = calls[1];
  if (result?.role !== 'tool') throw new Error('Expected tool response');

  const sizes = {
    system: new TextEncoder().encode(ASSISTANT_SYSTEM).length,
    tools: jsonBytes(declarations),
    history: jsonBytes(toGeminiContents(messages.slice(0, -1))),
    question: jsonBytes(
      toGeminiContents([{ ...question, appContext: chatRequestContext('01/12/2026', false) }]),
    ),
    toolResults: jsonBytes(toGeminiContents([result])[0]),
    toolCount: declarations.length,
  };
  expect(declarations.map(({ name }) => name)).toEqual(['tools_enable_domains', 'ui_show']);
  expect(sizes.tools).toBeLessThan(5_000);
  expect(toGeminiContents(messages.slice(0, -1))).toHaveLength(24);
  expect(sizes.toolResults).toBeGreaterThan(8_000);
  if (process.env.CHAT_PAYLOAD_AUDIT) process.stdout.write(JSON.stringify(sizes) + '\n');
});
