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
  id: ChatProviderId = 'google-ai-studio',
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

const user: ChatMessage = { role: 'user', text: 'Confira meu inventário.' };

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
    const source = { provider: 'google-ai-studio', model: 'test' };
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
    const call = { id: 'vision', name: 'boxes_get_media', args: {} };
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
    const remove = tool('boxes_remove_item', true, { ok: true });
    const provider = scriptedProvider([
      [
        {
          type: 'message',
          message: {
            role: 'assistant',
            text: 'Vou remover.',
            toolCalls: [{ id: 'c1', name: 'boxes_remove_item', args: { boxCode: 'CX-001' } }],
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
    const update = tool('boxes_upsert_item', false, { name: 'Cafeteira' });
    const toolCalls = [
      'boxes_remove_item',
      'boxes_remove_item',
      'boxes_upsert_item',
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

  it('retoma com AI Studio sem repetir a ferramenta ou manter texto parcial do Nano', async () => {
    const search = tool('boxes_search', false, { mode: 'vector', hits: [{ boxCode: 'CX-001' }] });
    const nano = scriptedProvider(
      [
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
      ],
      'gemini-nano-local',
    );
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
      providers: [nano, studio],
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
    const first = scriptedProvider([[error]]);
    const studio = scriptedProvider([], 'anthropic');
    await expect(
      runChatTurn({
        providers: [first, studio],
        system: 's',
        messages: [user],
        tools: [],
        confirm: () => Promise.resolve(true),
        onEvent: () => undefined,
      }),
    ).rejects.toMatchObject({ failures: [{ provider: 'google-ai-studio', error }] });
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
  it.each(['auto', 'gemini-nano-local', 'google-ai-studio'] as const)(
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
        const studio = scriptedProvider([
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
        const clients = {
          'gemini-nano-local': createNanoChatProvider(),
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
          expect(studio.requests).toHaveLength(0);
        } else {
          await expect(request).resolves.toContainEqual(
            expect.objectContaining({ text: reply.message.text }),
          );
          expect(local).not.toHaveBeenCalled();
          expect(studio.requests[0]?.forceTools).toBe(true);
          expect(search.execute).toHaveBeenCalledOnce();
          expect(studio.requests[1]?.forceTools).toBeUndefined();
        }
      } finally {
        vi.unstubAllGlobals();
      }
    },
  );
});

describe('chat termination', () => {
  const read = { role: 'user', text: 'Confira os dados de transporte' } as const;
  const toolReply = (name: string, id = 'c1', args: Record<string, unknown> = {}) =>
    ({
      type: 'message',
      message: { role: 'assistant', text: '', toolCalls: [{ id, name, args }] },
    }) satisfies ChatStreamEvent;
  const answer = {
    type: 'message',
    message: { role: 'assistant', text: 'Resultado parcial confirmado.', toolCalls: [] },
  } satisfies ChatStreamEvent;

  it('keeps all 33 photos across two transactional reviews', async () => {
    const photos = Array.from({ length: 33 }, (_, i) => ({
      description: `Foto ${i}: ${'evidência '.repeat(250)}`,
    }));
    const first = {
      moveId: 'test',
      boxes: [{ code: 'CX-001', photos: photos.slice(0, 17) }],
      hasMore: true,
    };
    const second = {
      moveId: 'test',
      boxes: [{ code: 'CX-002', photos: photos.slice(17) }],
      hasMore: false,
    };
    const list = tool('boxes_list_pending_review', false, second);
    vi.mocked(list.execute).mockResolvedValueOnce({ response: { result: first } });
    const mark = tool('boxes_mark_reviewed', false, { ok: true });
    const provider = scriptedProvider([
      [toolReply('boxes_list_pending_review', 'list1')],
      [toolReply('boxes_mark_reviewed', 'write1', { boxCode: 'CX-001' })],
      [toolReply('boxes_list_pending_review', 'list2')],
      [toolReply('boxes_mark_reviewed', 'write2', { boxCode: 'CX-002' })],
      [answer],
    ]);
    await runChatTurn({
      providers: [provider],
      system: 'test',
      tools: [list, mark],
      messages: [{ role: 'user', text: 'revise as caixas' }],
      maxRounds: 1,
      confirm: vi.fn(),
      onEvent: vi.fn(),
    });
    expect(mark.execute).toHaveBeenCalledTimes(2);
    expect(provider.requests[1]?.messages.at(-1)).toMatchObject({
      role: 'tool',
      results: [{ response: { result: first } }],
    });
    expect(provider.requests[3]?.messages.at(-1)).toMatchObject({
      role: 'tool',
      results: [{ response: { result: second } }],
    });
  });

  it('reviews a batch of named boxes without spending the ordinary tool budget', async () => {
    const codes = ['CX-001', 'CX-002', 'CX-003', 'CX-004', 'CX-005', 'CX-006', 'CX-007'];
    const list = tool('boxes_list_pending_review', false, { result: {} });
    for (const code of codes)
      vi.mocked(list.execute).mockResolvedValueOnce({
        response: { result: { moveId: 'test', boxes: [{ code }], hasMore: false } },
      });
    const update = tool('boxes_update_box', false, { ok: true });
    const mark = tool('boxes_mark_reviewed', false, { ok: true });
    const provider = scriptedProvider([
      ...codes.flatMap((boxCode) => [
        [toolReply('boxes_list_pending_review', `list-${boxCode}`, { boxCode })],
        [toolReply('boxes_update_box', `update-${boxCode}`, { boxCode, name: 'Panelas' })],
        [toolReply('boxes_mark_reviewed', `mark-${boxCode}`, { boxCode })],
      ]),
      [answer],
    ]);
    await runChatTurn({
      providers: [provider],
      system: 'test',
      tools: [list, update, mark],
      messages: [{ role: 'user', text: 'revise as caixas' }],
      confirm: vi.fn(),
      onEvent: vi.fn(),
    });
    expect(mark.execute).toHaveBeenCalledTimes(7);
    expect(update.execute).toHaveBeenCalledTimes(7);
  });

  it('caps tool rounds at six and then requests one answer without tools', async () => {
    const verify = tool('truck_get_plan', false, { result: 'confirmed' });
    const provider = scriptedProvider([
      ...Array.from({ length: 6 }, (_, n) => [toolReply('truck_get_plan', `step-${n}`)]),
      [answer],
    ]);
    const result = await runChatTurn({
      providers: [provider],
      system: '',
      messages: [read],
      tools: [verify],
      confirm: vi.fn(),
      onEvent: vi.fn(),
      maxRounds: 25,
    });
    expect(verify.execute).toHaveBeenCalledTimes(6);
    expect(provider.requests).toHaveLength(7);
    expect(provider.requests.at(-1)).toMatchObject({ tools: [], finalAnswer: true });
    expect(result.at(-1)).toMatchObject({ text: answer.message.text });
  });

  it('finalizes after a tool timeout without executing the next mutation', async () => {
    const slow = {
      ...tool('truck_get_plan', false, {}),
      execute: vi.fn(() => new Promise<never>(() => undefined)),
    };
    const write = tool('truck_update_config', false, {});
    const batch = toolReply('truck_get_plan');
    batch.message.toolCalls.push({ id: 'write', name: 'truck_update_config', args: {} });
    const provider = scriptedProvider([[batch], [answer]]);
    const events = vi.fn();
    await expect(
      runChatTurn({
        providers: [provider],
        messages: [read],
        system: '',
        tools: [slow, write],
        confirm: vi.fn(),
        onEvent: events,
        stepTimeoutMs: 20,
      }),
    ).resolves.toContainEqual(expect.objectContaining({ text: answer.message.text }));
    expect(write.execute).not.toHaveBeenCalled();
    expect(provider.requests.at(-1)?.tools).toEqual([]);
    expect(events).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'tool-end', status: 'error' }),
    );
  });

  it('returns a terminal error if the provider fails even without tools', async () => {
    const failed = new ChatProviderError('unavailable', 'simulated failure');
    const provider = scriptedProvider([[toolReply('truck_get_plan')], [failed], [failed]]);
    const verify = tool('truck_get_plan', false, { capacity: 15 });
    await expect(
      runChatTurn({
        providers: [provider],
        system: '',
        messages: [read],
        tools: [verify],
        confirm: vi.fn(),
        onEvent: vi.fn(),
      }),
    ).rejects.toMatchObject({ failures: [{ error: failed }] });
    expect(provider.requests.at(-1)?.tools).toEqual([]);
    expect(verify.execute).toHaveBeenCalledOnce();
  });

  it('answers the yellow toolbox question with verified inline photos without opening boxes', async () => {
    const hits = [
      {
        boxCode: 'CR-001',
        snippet: 'Alicate universal amarelo, trena amarela e maletas de ferramentas',
        path: 'moves/fixture/boxes/CR-001/photos/trena',
      },
      {
        boxCode: 'CX-007',
        snippet: 'Ferramentas do Sofá Baú: caixas de ferramentas',
        path: 'moves/fixture/boxes/CX-007/photos/sofa',
      },
      { boxCode: 'CX-005', snippet: 'Maleta de ferramentas preta' },
    ];
    const search = tool('boxes_search', false, { hits });
    const details = tool('boxes_get_box', false, {});
    const audios = tool('boxes_list_audios', false, {});
    const show = {
      ...tool('ui_show', false, {}),
      execute: vi.fn(() =>
        Promise.resolve({
          response: { ok: true },
          presentation: [
            { kind: 'entity' as const, ref: { entity: { type: 'box' as const, id: 'CR-001' } } },
          ],
        }),
      ),
    };
    const final =
      'Não achei exatamente, mas tem ferramentas na CR-001 e caixas de ferramentas na CX-007.';
    const discovery = toolReply('tools_enable_domains', 'enable-boxes');
    const domainCall = discovery.message.toolCalls[0];
    if (!domainCall) throw new Error('Expected domain tool call');
    domainCall.args = { domains: ['boxes'] };
    const provider = scriptedProvider([
      [discovery],
      [toolReply('boxes_search')],
      [toolReply('boxes_get_box')],
      [{ type: 'message', message: { role: 'assistant', text: final, toolCalls: [] } }],
    ]);
    const question =
      'você consegue achar uma caixa onde guardei uma caixinha de ferramenta amarela';
    const transcript = await runChatTurn({
      providers: [provider],
      messages: [{ role: 'user', text: question }],
      system: '',
      tools: [search, details, audios, show],
      optimizeContext: true,
      confirm: vi.fn(),
      onEvent: vi.fn(),
    });
    expect(search.execute).toHaveBeenCalledOnce();
    expect(details.execute).not.toHaveBeenCalled();
    expect(audios.execute).not.toHaveBeenCalled();
    expect(show.execute).toHaveBeenCalledWith({
      display: 'inline',
      items: [
        { type: 'photo', id: hits[0]?.path },
        { type: 'photo', id: hits[1]?.path },
        { type: 'box', id: 'CR-001' },
        { type: 'box', id: 'CX-007' },
      ],
    });
    expect(provider.requests[0]?.tools.map(({ name }) => name)).toContain('ui_show');
    expect(provider.requests.at(-1)?.tools).toEqual([]);
    expect(transcript.at(-1)).toMatchObject({ text: final });
  });

  it('retries without forcing a tool when the provider rejects the forced call after a domain loads', async () => {
    const search = tool('boxes_search', false, { hits: [{ boxCode: 'CX-001' }] });
    const discovery = toolReply('tools_enable_domains', 'enable-boxes');
    const domainCall = discovery.message.toolCalls[0];
    if (!domainCall) throw new Error('Expected domain tool call');
    domainCall.args = { domains: ['boxes'] };
    const provider = scriptedProvider([
      [discovery],
      [new ChatProviderError('unavailable', 'forced tool_choice rejected')],
      [toolReply('boxes_search')],
      [{ type: 'message', message: { role: 'assistant', text: 'Na CX-001.', toolCalls: [] } }],
    ]);
    const transcript = await runChatTurn({
      providers: [provider],
      messages: [{ role: 'user', text: 'cadê o peitoral do gato?' }],
      system: '',
      tools: [search],
      optimizeContext: true,
      confirm: vi.fn(),
      onEvent: vi.fn(),
    });
    expect(provider.requests[1]?.forceTools).toBe(true);
    expect(provider.requests[2]?.forceTools).toBeUndefined();
    expect(search.execute).toHaveBeenCalledOnce();
    expect(transcript.at(-1)).toMatchObject({ text: 'Na CX-001.' });
  });
});
