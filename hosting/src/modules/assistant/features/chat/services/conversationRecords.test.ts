import { describe, expect, it } from 'vitest';
import type { ChatEntry } from '../models/chatEntry';
import type { ChatMessage } from '../models/chatProvider';
import { fragmentRecord, restoreRecords, type ConversationFragment } from './conversationRecords';

const user = (id: string, text: string): ChatEntry => ({ id, kind: 'user', text });
const tool = (
  callId: string,
  patch: Partial<Extract<ChatEntry, { kind: 'tool' }>> = {},
): ChatEntry => ({
  id: `e-${callId}`,
  kind: 'tool',
  callId,
  name: 'boxes_list',
  args: { moveId: 'm' },
  status: 'done',
  result: JSON.stringify({ result: { code: callId } }, null, 2),
  ...patch,
});

function records(turn: string, entries: ChatEntry[], messages: ChatMessage[] = []) {
  const fragments: ConversationFragment[] = [
    ...entries.flatMap((entry, index) => fragmentRecord(turn, 'entry', index, entry)),
    ...messages.flatMap((message, index) => fragmentRecord(turn, 'message', index, message)),
  ];
  return fragments;
}

describe('restoreRecords transcript recovery', () => {
  it('rebuilds a question and its finished tools from entries when the old runner saved no transcript', () => {
    const restored = restoreRecords(
      records('1', [
        user('u', 'Liste'),
        tool('a'),
        tool('b', { status: 'error', result: '{"error":"x"}' }),
      ]),
    );
    expect(restored.messages).toEqual([
      { role: 'user', text: 'Liste' },
      {
        role: 'assistant',
        text: '',
        toolCalls: [
          { id: 'a', name: 'boxes_list', args: { moveId: 'm' } },
          { id: 'b', name: 'boxes_list', args: { moveId: 'm' } },
        ],
      },
      {
        role: 'tool',
        results: [
          { id: 'a', name: 'boxes_list', response: { result: { code: 'a' } } },
          { id: 'b', name: 'boxes_list', response: { error: 'x' } },
        ],
      },
    ]);
  });

  it('skips running, rejected, non-JSON and non-object results instead of inventing outputs', () => {
    const restored = restoreRecords(
      records('1', [
        user('u', 'Liste'),
        tool('running', { status: 'running', result: null }),
        tool('declined', { status: 'rejected', result: 'Recusado' }),
        tool('broken', { result: '{"truncated' }),
        tool('array', { result: '[1]' }),
        tool('null', { result: 'null' }),
      ]),
    );
    expect(restored.messages).toEqual([{ role: 'user', text: 'Liste' }]);
    expect(
      restored.entries.find((entry) => entry.kind === 'tool' && entry.callId === 'running'),
    ).toMatchObject({
      status: 'rejected',
    });
  });

  it('adds only the missing tool pair after checkpointed rounds of an interrupted turn', () => {
    const saved: ChatMessage[] = [
      { role: 'user', text: 'Liste' },
      {
        role: 'assistant',
        text: '',
        toolCalls: [{ id: 'a', name: 'boxes_list', args: { moveId: 'm' } }],
        raw: { keep: 1 },
      },
      {
        role: 'tool',
        results: [{ id: 'a', name: 'boxes_list', response: { result: { code: 'a' } } }],
      },
    ];
    const restored = restoreRecords(
      records('1', [user('u', 'Liste'), tool('a'), tool('b')], saved),
    );
    expect(restored.messages.slice(0, 3)).toEqual(saved);
    expect(restored.messages).toHaveLength(5);
    expect(restored.messages[3]).toMatchObject({ toolCalls: [{ id: 'b' }] });
    expect(restored.messages[4]).toMatchObject({
      results: [{ id: 'b', response: { result: { code: 'b' } } }],
    });
  });

  it('leaves answered turns alone, including tool entries that were never in the transcript', () => {
    const saved: ChatMessage[] = [
      { role: 'user', text: 'Onde?' },
      { role: 'assistant', text: 'Na caixa.', toolCalls: [] },
    ];
    const restored = restoreRecords(records('1', [user('u', 'Onde?'), tool('summary-1')], saved));
    expect(restored.messages).toEqual(saved);
  });

  it('keeps later turns in order and recovers each old interrupted turn once', () => {
    const second: ChatMessage[] = [
      { role: 'user', text: 'Depois' },
      { role: 'assistant', text: 'Pronto.', toolCalls: [] },
    ];
    const fragments = [
      ...records('1', [user('u1', 'Antes'), tool('a')]),
      ...records(
        '2',
        [user('u2', 'Depois'), { id: 'r', kind: 'assistant', text: 'Pronto.' }],
        second,
      ),
    ];
    const restored = restoreRecords(fragments);
    expect(restored.messages.map((message) => message.role)).toEqual([
      'user',
      'assistant',
      'tool',
      'user',
      'assistant',
    ]);
    expect(restoreRecords(fragments).messages).toEqual(restored.messages);
  });

  it('aligns repeated and legacy single-snapshot questions by order', () => {
    const entries = [
      user('u1', 'Sim'),
      { id: 'r1', kind: 'assistant', text: 'Ok' } as const,
      user('u2', 'Sim'),
      tool('a'),
    ];
    const messages: ChatMessage[] = [
      { role: 'user', text: 'Sim' },
      { role: 'assistant', text: 'Ok', toolCalls: [] },
    ];
    const restored = restoreRecords(records('0000000000000_legacy', entries, messages));
    expect(restored.messages.map((message) => message.role)).toEqual([
      'user',
      'assistant',
      'user',
      'assistant',
      'tool',
    ]);
  });
});
