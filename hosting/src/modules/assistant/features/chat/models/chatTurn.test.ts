import { describe, expect, it, vi } from 'vitest';
import {
  ChatProviderError,
  type ChatMessage,
  type ChatProviderId,
  type ChatProvider,
  type ChatRequest,
  type ChatStreamEvent,
} from './chatProvider';
import { runChatTurn, type ChatTool, type ChatTurnEvent } from './chatTurn';
import { chatProviderOrder } from './chatRouting';
import { createNanoChatProvider } from '../services/nanoChatProvider';

function scriptedProvider(
  replies: (ChatStreamEvent | Error)[][],
  id: ChatProviderId = 'google-vertex',
): ChatProvider & { requests: ChatRequest[] } {
  const requests: ChatRequest[] = [];
  return {
    id,
    model: 'test',
    requests,
    async *send(request) {
      requests.push({ ...request, messages: [...request.messages] });
      const reply = replies.shift() ?? [];
      for (const event of reply) {
        await Promise.resolve();
        if (event instanceof Error) throw event;
        yield event;
      }
    },
  };
}

const tool = (name: string, needsConfirmation: boolean, result: unknown): ChatTool => ({
  declaration: { name, description: name, parameters: { type: 'object' } },
  needsConfirmation,
  execute: vi.fn(() => Promise.resolve({ response: { result } })),
});

const user: ChatMessage = { role: 'user', text: 'quais caixas têm cabo HDMI?' };

describe('runChatTurn', () => {
  it('executa ferramentas de leitura sem confirmar e devolve o resultado ao modelo', async () => {
    const search = tool('boxes_search', false, { mode: 'vector', hits: [{ boxCode: 'CX-001' }] });
    const provider = scriptedProvider([
      [
        {
          type: 'message',
          message: {
            role: 'assistant',
            text: '',
            toolCalls: [{ id: 'c1', name: 'boxes_search', args: {} }],
          },
        },
      ],
      [
        { type: 'text', delta: 'Na CX-001.' },
        { type: 'usage', usage: { inputTokens: 10, outputTokens: 3 } },
        { type: 'message', message: { role: 'assistant', text: 'Na CX-001.', toolCalls: [] } },
      ],
    ]);
    const events: ChatTurnEvent[] = [];
    const confirm = vi.fn(() => Promise.resolve(true));
    const messages = await runChatTurn({
      providers: [provider],
      system: 's',
      messages: [user],
      tools: [search],
      confirm,
      onEvent: (event) => events.push(event),
    });
    expect(confirm).not.toHaveBeenCalled();
    expect(search.execute).toHaveBeenCalledWith({});
    expect(messages.map((message) => message.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'assistant',
    ]);
    expect(provider.requests[1]?.messages.at(-1)).toEqual({
      role: 'tool',
      results: [
        {
          id: 'c1',
          name: 'boxes_search',
          response: { result: { mode: 'vector', hits: [{ boxCode: 'CX-001' }] } },
        },
      ],
    });
    const source = { provider: 'google-vertex', model: 'test' };
    expect(events).toContainEqual({
      type: 'usage',
      usage: { inputTokens: 10, outputTokens: 3 },
      source,
    });
    expect(events).toContainEqual({ type: 'text', delta: 'Na CX-001.', source });
    const toolEnd = events.find((event) => event.type === 'tool-end');
    expect(toolEnd?.status).toBe('done');
    expect(toolEnd?.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('entrega pixels ao provedor, mas não ao histórico nem aos eventos de tela', async () => {
    const call = { id: 'vision', name: 'boxes_get_photo_image', args: {} };
    const image = { mimeType: 'image/jpeg', data: 'AAAA' };
    const provider = scriptedProvider([
      [{ type: 'message', message: { role: 'assistant', text: '', toolCalls: [call] } }],
      [{ type: 'message', message: { role: 'assistant', text: 'Uma foto', toolCalls: [] } }],
    ]);
    const events: ChatTurnEvent[] = [];
    const messages = await runChatTurn({
      providers: [provider],
      system: 's',
      messages: [user],
      tools: [
        {
          ...tool(call.name, false, 'foto'),
          execute: () => Promise.resolve({ response: { result: 'foto' }, image }),
        },
      ],
      confirm: () => Promise.resolve(true),
      onEvent: (event) => events.push(event),
    });
    expect(provider.requests[1]?.inlineImages?.get(call.id)).toEqual(image);
    expect(JSON.stringify({ events, messages })).not.toContain(image.data);
  });

  it('pede confirmação antes de remover dados e não executa se o usuário recusar', async () => {
    const remove = tool('boxes_remove_box', true, { ok: true });
    const provider = scriptedProvider([
      [
        {
          type: 'message',
          message: {
            role: 'assistant',
            text: 'Vou remover.',
            toolCalls: [{ id: 'c1', name: 'boxes_remove_box', args: { boxCode: 'CX-001' } }],
          },
        },
      ],
      [{ type: 'message', message: { role: 'assistant', text: 'Ok, não removi.', toolCalls: [] } }],
    ]);
    const events: ChatTurnEvent[] = [];
    await runChatTurn({
      providers: [provider],
      system: 's',
      messages: [user],
      tools: [remove],
      confirm: () => Promise.resolve(false),
      onEvent: (event) => events.push(event),
    });
    expect(remove.execute).not.toHaveBeenCalled();
    expect(events.find((event) => event.type === 'tool-start')).toMatchObject({ awaiting: true });
    expect(events.find((event) => event.type === 'tool-end')).toMatchObject({ status: 'rejected' });
  });

  it('aplica a autorização e a revogação a cada chamada destrutiva', async () => {
    const remove = tool('boxes_remove_item', true, { removed: true });
    const update = tool('boxes_update_item', false, { name: 'Cafeteira' });
    const toolCalls = [
      'boxes_remove_item',
      'boxes_remove_item',
      'boxes_update_item',
      'boxes_remove_item',
    ].map((name, index) => ({ id: `c${index}`, name, args: {} }));
    const provider = scriptedProvider([
      [{ type: 'message', message: { role: 'assistant', text: '', toolCalls } }],
      [{ type: 'message', message: { role: 'assistant', text: 'Pronto.', toolCalls: [] } }],
    ]);
    let allowed = false;
    const confirm = vi.fn(() => {
      allowed = true;
      return Promise.resolve(confirm.mock.calls.length === 1);
    });
    const events: ChatTurnEvent[] = [];
    await runChatTurn({
      providers: [provider],
      system: 's',
      messages: [user],
      tools: [remove, update],
      confirm,
      isAutoConfirmed: () => allowed,
      onEvent: (event) => {
        events.push(event);
        if (event.type === 'tool-end' && event.call.id === 'c1') allowed = false;
      },
    });
    expect(confirm.mock.calls).toHaveLength(2);
    expect(remove.execute).toHaveBeenCalledTimes(2);
    expect(update.execute).toHaveBeenCalledTimes(1);
    expect(
      events.filter((event) => event.type === 'tool-start').map((event) => event.awaiting),
    ).toEqual([true, false, false, true]);
    expect(
      events.find((event) => event.type === 'tool-end' && event.call.id === 'c2'),
    ).toMatchObject({ status: 'done', response: { result: { name: 'Cafeteira' } } });
    expect(
      events.find((event) => event.type === 'tool-end' && event.call.id === 'c3'),
    ).toMatchObject({ status: 'rejected' });
  });

  it('executa a ação confirmada', async () => {
    const create = tool('boxes_create_box', true, { code: 'CX-002' });
    const provider = scriptedProvider([
      [
        {
          type: 'message',
          message: {
            role: 'assistant',
            text: '',
            toolCalls: [{ id: 'c1', name: 'boxes_create_box', args: {} }],
          },
        },
      ],
      [{ type: 'message', message: { role: 'assistant', text: 'Criei a CX-002.', toolCalls: [] } }],
    ]);
    const events: ChatTurnEvent[] = [];
    await runChatTurn({
      providers: [provider],
      system: 's',
      messages: [user],
      tools: [create],
      confirm: () => Promise.resolve(true),
      onEvent: (event) => events.push(event),
    });
    expect(create.execute).toHaveBeenCalledTimes(1);
    expect(events.map((event) => event.type)).toContain('tool-running');
  });

  it('retoma com AI Studio sem repetir a ferramenta ou manter texto parcial do Vertex', async () => {
    const search = tool('boxes_search', false, { mode: 'vector', hits: [{ boxCode: 'CX-001' }] });
    const vertex = scriptedProvider([
      [
        {
          type: 'message',
          message: {
            role: 'assistant',
            text: '',
            toolCalls: [{ id: 'c1', name: 'boxes_search', args: {} }],
          },
        },
      ],
      [{ type: 'text', delta: 'parcial' }, new ChatProviderError('unavailable', '503')],
    ]);
    const studio = scriptedProvider(
      [
        [
          { type: 'usage', usage: { inputTokens: 10, outputTokens: 3 } },
          { type: 'message', message: { role: 'assistant', text: 'Na CX-001.', toolCalls: [] } },
        ],
      ],
      'google-ai-studio',
    );
    const events: ChatTurnEvent[] = [];
    const messages = await runChatTurn({
      providers: [vertex, studio],
      system: 's',
      messages: [user],
      tools: [search],
      confirm: () => Promise.resolve(true),
      onEvent: (event) => events.push(event),
    });
    expect(search.execute).toHaveBeenCalledTimes(1);
    expect(studio.requests[0]?.messages.at(-1)?.role).toBe('tool');
    expect(events).toContainEqual({ type: 'assistant-retry' });
    const source = { provider: 'google-ai-studio', model: 'test' };
    expect(messages.at(-1)).toMatchObject({ text: 'Na CX-001.', source });
    expect(events).toContainEqual({
      type: 'usage',
      usage: { inputTokens: 10, outputTokens: 3 },
      source,
    });
  });

  it('não tenta outro provedor se falhar App Check', async () => {
    const error = new ChatProviderError('app-check', 'invalid token');
    const vertex = scriptedProvider([[error]]);
    const studio = scriptedProvider([], 'google-ai-studio');
    await expect(
      runChatTurn({
        providers: [vertex, studio],
        system: 's',
        messages: [user],
        tools: [],
        confirm: () => Promise.resolve(true),
        onEvent: () => undefined,
      }),
    ).rejects.toMatchObject({ failures: [{ provider: 'google-vertex', error }] });
    expect(studio.requests).toHaveLength(0);
  });
});

describe('pergunta de inventário sem a flag do Nano', () => {
  const question: ChatMessage = {
    role: 'user',
    text: 'você consegue achar uma caixa onde guardei uma caixinha de ferramenta amarela',
  };
  const reply = {
    type: 'message',
    message: { role: 'assistant', text: 'Na CX-001.', toolCalls: [] },
  } satisfies ChatStreamEvent;
  it.each(['auto', 'gemini-nano-local', 'google-vertex', 'google-ai-studio'] as const)(
    'respeita o modo %s',
    async (selected) => {
      vi.stubGlobal('isSecureContext', true);
      vi.stubGlobal('LanguageModelToolCall', undefined);
      const local = vi.fn().mockResolvedValue('{"needsTools":true,"answer":""}');
      vi.stubGlobal('LanguageModel', {
        availability: vi.fn().mockResolvedValue('available'),
        create: vi.fn().mockResolvedValue({ destroy: vi.fn(), prompt: local }),
      });
      try {
        const search = tool('boxes_search', false, { hits: [{ boxCode: 'CX-001' }] });
        const vertex = scriptedProvider([
          [
            {
              type: 'message',
              message: {
                role: 'assistant',
                text: '',
                toolCalls: [
                  {
                    id: 'c',
                    name: 'boxes_search',
                    args: { query: 'caixinha de ferramenta amarela' },
                  },
                ],
              },
            },
          ],
          [reply],
        ]);
        const studio = scriptedProvider([[reply]], 'google-ai-studio');
        const clients = {
          'gemini-nano-local': createNanoChatProvider(),
          'google-vertex': vertex,
          'google-ai-studio': studio,
        };
        const providers = chatProviderOrder(selected, true).flatMap((id) =>
          id === 'openai' || id === 'anthropic' ? [] : [clients[id]],
        );
        const request = runChatTurn({
          providers,
          system: '',
          messages: [question],
          tools: [search],
          confirm: vi.fn(),
          onEvent: vi.fn(),
        });
        if (selected === 'gemini-nano-local') {
          await expect(request).rejects.toMatchObject({
            failures: [{ provider: selected, error: { code: 'requires-tools' } }],
          });
          expect(vertex.requests).toHaveLength(0);
          expect(studio.requests).toHaveLength(0);
        } else {
          await expect(request).resolves.toContainEqual(
            expect.objectContaining({ text: reply.message.text }),
          );
          expect(local).toHaveBeenCalledTimes(selected === 'auto' ? 1 : 0);
          expect(vertex.requests[0]?.forceTools).toBe(selected === 'auto' ? true : undefined);
          if (selected !== 'google-ai-studio') {
            expect(search.execute).toHaveBeenCalledOnce();
            expect(vertex.requests[1]?.forceTools).toBeUndefined();
          }
        }
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});
