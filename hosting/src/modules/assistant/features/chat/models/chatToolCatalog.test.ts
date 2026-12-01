import { expect, it, vi } from 'vitest';
import { nanoChatHistory } from './nanoChatHistory';
import { createChatToolCatalog, ENABLE_DOMAINS } from './chatToolCatalog';
import type { ChatMessage, ChatProvider, ChatRequest, ChatToolCall } from './chatProvider';
import { runChatTurn, type ChatTool, type ChatTurnEvent } from './chatTurn';

function fixture(name: string): ChatTool {
  return {
    declaration: {
      name,
      description: 'Purpose of this tool.',
      parameters: { type: 'object', properties: { boxCode: { type: 'string' } } },
    },
    needsConfirmation: true,
    execute: vi.fn().mockResolvedValue({ response: { ok: true } }),
  };
}
function call(name: string, args: Record<string, unknown>, id = name): ChatToolCall {
  return { id, name, args };
}

it('recovers from invalid discovery and declares every tool of each domain on the next request', async () => {
  const home = fixture('home_get_plan');
  const review = fixture('boxes_list_pending_review');
  const update = fixture('boxes_update_item');
  const tools = [review, update, home, fixture('truck_get_plan')];
  const calls = [
    call(ENABLE_DOMAINS, { domains: [] }, 'bad'),
    call(ENABLE_DOMAINS, { domains: ['home', 'boxes'] }, 'good'),
    call(review.declaration.name, {}),
  ];
  const requests: ChatRequest[] = [];
  const provider: ChatProvider = {
    id: 'openai',
    model: 'test',
    async *send(request) {
      await Promise.resolve();
      requests.push(request);
      const next = calls.shift();
      yield {
        type: 'message',
        message: { role: 'assistant', text: next ? '' : 'Done', toolCalls: next ? [next] : [] },
      };
    },
  };
  const onEvent = vi.fn<(event: ChatTurnEvent) => void>();
  const history = await runChatTurn({
    providers: [provider],
    system: 'stable',
    messages: [{ role: 'user', text: 'revise as caixas' }],
    tools,
    optimizeContext: true,
    confirm: vi.fn().mockResolvedValue(true),
    onEvent,
    maxRounds: 1,
  });
  expect(requests[0]?.tools.map(({ name }) => name)).toEqual([ENABLE_DOMAINS]);
  expect(requests[1]?.tools).toEqual(requests[0]?.tools);
  expect(requests[2]?.tools).toEqual([home.declaration, review.declaration, update.declaration]);
  expect(requests[2]?.messages.at(-1)).toMatchObject({
    role: 'tool',
    results: [
      {
        id: 'good',
        response: {
          enabledDomains: ['home', 'boxes'],
          catalog: [home, review, update].map(({ declaration: { name, description } }) => ({
            name,
            description,
          })),
        },
      },
    ],
  });
  expect(
    onEvent.mock.calls.some(
      ([event]) => event.type === 'tool-end' && event.call.id === 'bad' && event.status === 'error',
    ),
  ).toBe(true);
  expect(createChatToolCatalog(tools, history).declarations()).toEqual([
    requests[0]?.tools[0],
    ...(requests[2]?.tools ?? []),
  ]);
  expect(review.execute).toHaveBeenCalledOnce();
});

it('restores the domain, never a tool outside its available permissions or a legacy schema action', () => {
  const read = fixture('boxes_get_box');
  const history: ChatMessage[] = [
    {
      role: 'tool',
      results: [
        { id: 'd', name: ENABLE_DOMAINS, response: { enabledDomains: ['boxes'] } },
        { id: 's', name: 'tools_describe', response: { enabledTools: ['boxes_remove_item'] } },
      ],
    },
  ];
  const catalog = createChatToolCatalog([read], history);
  expect(catalog.declarations().map(({ name }) => name)).toEqual([
    ENABLE_DOMAINS,
    read.declaration.name,
  ]);
});

it('leaves the current turn and function-call pairs intact when bounding history', () => {
  const turn: ChatMessage[] = [
    { role: 'user', text: 'x'.repeat(9000) },
    { role: 'assistant', text: '', toolCalls: [call('boxes_get_box', {})] },
    { role: 'tool', results: [] },
  ];
  const last: ChatMessage = { role: 'user', text: 'Continue' };
  expect(nanoChatHistory([...turn, last])).toEqual({ messages: [last], omitted: true });
  expect(nanoChatHistory(turn)).toEqual({ messages: turn, omitted: false });
});
