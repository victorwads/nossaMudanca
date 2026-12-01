import { afterEach, expect, it, vi } from 'vitest';
import type { BoxForReview } from '@nossa-mudanca/app-tools';
import { reviewWithNano } from './nanoReview';

const box: BoxForReview = {
  code: 'CX-001',
  name: '',
  category: '',
  aiReview: { status: 'pending' },
  expectedContentChangedAt: null,
  photos: [],
  audios: [],
  items: [],
};
const plan = { additions: [{ name: 'Copo', quantity: 1, description: '' }], updates: [] };
const signal = new AbortController().signal;
afterEach(() => vi.unstubAllGlobals());
function stub(prompt: unknown) {
  vi.stubGlobal('isSecureContext', true);
  const create = vi.fn().mockResolvedValue({ prompt, destroy: vi.fn() });
  vi.stubGlobal('LanguageModel', { availability: vi.fn().mockResolvedValue('available'), create });
  return create;
}

it('uses the native proposal tool when available without dispatching mutations', async () => {
  for (const name of [
    'LanguageModelToolCall',
    'LanguageModelToolSuccess',
    'LanguageModelToolError',
  ])
    vi.stubGlobal(
      name,
      class ToolPart {
        constructor(readonly value: unknown) {}
      },
    );
  const prompt = vi
    .fn()
    .mockResolvedValue([
      { type: 'tool-call', value: { callId: 'local', name: 'propose_item_plan', arguments: plan } },
    ]);
  const create = stub(prompt);
  await expect(
    reviewWithNano(
      { ...box, audios: [{ path: 'a', createdAt: '', transcript: 'Há um copo.' }] },
      'Review',
      signal,
      vi.fn(),
    ),
  ).resolves.toEqual(plan);
  expect(create).toHaveBeenCalledWith(
    expect.objectContaining({ tools: [expect.objectContaining({ name: 'propose_item_plan' })] }),
  );
  expect(prompt).toHaveBeenCalledOnce();
});

it('splits quota failures and deduplicates evidence in the structured local fallback', async () => {
  const prompt = vi
    .fn()
    .mockRejectedValueOnce(new DOMException('too long', 'QuotaExceededError'))
    .mockResolvedValue(JSON.stringify(plan));
  stub(prompt);
  await expect(
    reviewWithNano(
      { ...box, audios: [{ path: 'a', createdAt: '', transcript: 'Tenho um copo. '.repeat(70) }] },
      'Review',
      signal,
      vi.fn(),
    ),
  ).resolves.toEqual(plan);
  expect(prompt).toHaveBeenCalledTimes(3);
  expect(prompt.mock.calls[1]?.[1]).toMatchObject({ responseConstraint: { type: 'object' } });
});
