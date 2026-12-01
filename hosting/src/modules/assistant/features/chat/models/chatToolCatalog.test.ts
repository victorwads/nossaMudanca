import { expect, it, vi } from 'vitest';
import { boundedChatHistory, compactToolResponse } from './chatContext';
import { createChatToolCatalog, ENABLE_DOMAINS, DESCRIBE_TOOLS } from './chatToolCatalog';
import type { ChatMessage, ChatProvider, ChatRequest, ChatToolCall } from './chatProvider';
import { runChatTurn, type ChatTool } from './chatTurn';

function fixture(name: string): ChatTool {
  return {
    declaration: { name, description: 'Purpose of this tool.', parameters: { type: 'object' } },
    needsConfirmation: true,
    execute: vi.fn().mockResolvedValue({ response: { ok: true } }),
  };
}
function call(name: string, args: Record<string, unknown>): ChatToolCall {
  return { id: name, name, args };
}

it('adds schemas in activation order and reconstructs them on reopen', async () => {
  const tools = [fixture('home_get_plan'), fixture('truck_get_plan')];
  const calls = [
    call(ENABLE_DOMAINS, { domains: ['home', 'truck'] }),
    call(DESCRIBE_TOOLS, { names: ['truck_get_plan', 'home_get_plan'] }),
    call('truck_get_plan', {}),
  ];
  const requests: ChatRequest[] = [];
  const provider: ChatProvider = {
    id: 'google-ai-studio',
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
  const history = await runChatTurn({
    providers: [provider],
    system: 'stable',
    messages: [{ role: 'user', text: 'Confira o endereço.' }],
    tools,
    optimizeContext: true,
    confirm: vi.fn().mockResolvedValue(true),
    onEvent: vi.fn(),
  });
  const names = (request?: ChatRequest) => request?.tools.map(({ name }) => name);
  expect(names(requests[0])).toEqual([ENABLE_DOMAINS, DESCRIBE_TOOLS]);
  expect(names(requests[1])).toEqual(names(requests[0]));
  expect(names(requests[2])).toEqual([
    ENABLE_DOMAINS,
    DESCRIBE_TOOLS,
    'truck_get_plan',
    'home_get_plan',
  ]);
  expect(requests[2]?.messages.slice(0, requests[1]?.messages.length)).toEqual(
    requests[1]?.messages,
  );
  expect(
    createChatToolCatalog(tools, history)
      .declarations()
      .map(({ name }) => name),
  ).toEqual(names(requests[2]));
  expect(tools[1]?.execute).toHaveBeenCalledOnce();
});

it('does not activate an undeclared or unauthorized write from restored history', () => {
  const read = fixture('boxes_get_box');
  const history: ChatMessage[] = [
    {
      role: 'tool',
      results: [
        { id: 'd', name: ENABLE_DOMAINS, response: { enabledDomains: ['boxes'] } },
        {
          id: 's',
          name: DESCRIBE_TOOLS,
          response: { enabledTools: ['boxes_get_box', 'boxes_remove_item'] },
        },
      ],
    },
  ];
  const catalog = createChatToolCatalog([read], history);
  expect(catalog.get('boxes_get_box')).toBe(read);
  expect(catalog.get('boxes_remove_item')).toBeUndefined();
});

it('leaves the current turn and function-call pairs intact when bounding history', () => {
  const turn: ChatMessage[] = [
    { role: 'user', text: 'x'.repeat(9000) },
    { role: 'assistant', text: '', toolCalls: [call('boxes_get_box', {})] },
    { role: 'tool', results: [] },
  ];
  const last: ChatMessage = { role: 'user', text: 'Continue' };
  expect(boundedChatHistory([...turn, last])).toEqual([last]);
  expect(boundedChatHistory(turn)).toEqual(turn);
});

it('marks truncated review evidence instead of inventing document identifiers', () => {
  const result = compactToolResponse(
    {
      result: {
        boxes: [
          {
            code: 'CX-001',
            expectedContentChangedAt: '2026-01-01',
            description: 'x'.repeat(20_000),
          },
        ],
      },
    },
    'boxes_list_pending_review',
  );
  expect(result).toMatchObject({
    truncated: true,
    result: { boxes: [{ code: 'CX-001', expectedContentChangedAt: '2026-01-01' }] },
  });
});
