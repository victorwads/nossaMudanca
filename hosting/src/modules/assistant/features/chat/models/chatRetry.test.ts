import { expect, it } from 'vitest';
import type { ChatEntry } from './chatEntry';
import type { ChatTool } from './chatTurn';
import { failedQuestion } from './chatRetry';

const question: ChatEntry = { id: 'q', kind: 'user', text: 'Onde está a caixa?', forceTools: true };
const error: ChatEntry = { id: 'e', kind: 'error', text: 'Falhou' };
const search: ChatTool = {
  declaration: { name: 'boxes_search', description: '', parameters: {} },
  readOnly: true,
  needsConfirmation: false,
  execute: () => Promise.resolve({ response: {} }),
};
const call: ChatEntry = {
  id: 't',
  kind: 'tool',
  callId: 'call',
  name: 'boxes_search',
  args: {},
  status: 'done',
  result: '{}',
  durationMs: 1,
};

it('replays the question attached to the chosen error, not a later question or draft', () => {
  const later: ChatEntry = { id: 'later', kind: 'user', text: 'Outra pergunta' };
  expect(failedQuestion([question, call, error, later], 'e', [search])).toEqual({
    text: question.text,
    forceTools: true,
    readOnly: false,
  });
  expect(failedQuestion([error, later], 'e', [search])).toBeNull();
});

it('permits only reads when a write might already have happened, even on repeated retries', () => {
  const write: ChatEntry = { ...call, name: 'boxes_upsert_item', status: 'rejected', result: null };
  expect(failedQuestion([question, write, error], 'e', [search])?.readOnly).toBe(true);
  expect(failedQuestion([{ ...question, readOnly: true }, error], 'e', [search])?.readOnly).toBe(
    true,
  );
});
