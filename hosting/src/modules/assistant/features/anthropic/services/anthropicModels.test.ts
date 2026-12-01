import { afterEach, expect, it, vi } from 'vitest';
import {
  anthropicModelOptions,
  fetchAnthropicModelIds,
  latestHaiku,
  readAnthropicModelCache,
  selectableAnthropicModels,
  writeAnthropicModelCache,
} from './anthropicModels';

afterEach(() => vi.unstubAllGlobals());
const ids = [
  'claude-haiku-4-5',
  'claude-haiku-4-5-20251001',
  'claude-haiku-5-5',
  'claude-sonnet-5-5',
  'claude-opus-5-5',
  'claude-3-5-haiku-latest',
  'claude-fable-5-2',
];

it('finds the newest Haiku by version and ignores dated snapshots and legacy names', () => {
  expect(latestHaiku(ids)).toBe('claude-haiku-5-5');
  expect(latestHaiku([...ids, 'claude-haiku-6'])).toBe('claude-haiku-6');
  expect(latestHaiku(['claude-haiku-10-1', 'claude-haiku-9-9'])).toBe('claude-haiku-10-1');
  expect(latestHaiku(['claude-sonnet-5-5'])).toBeNull();
});

it('offers aliases only, Haiku line first and newest first inside a line', () => {
  expect(selectableAnthropicModels(ids)).toEqual([
    'claude-haiku-5-5',
    'claude-haiku-4-5',
    'claude-sonnet-5-5',
    'claude-opus-5-5',
    'claude-fable-5-2',
  ]);
  expect(anthropicModelOptions(null, 'claude-haiku-5-5')).toEqual([
    'claude-haiku-5-5',
    'claude-sonnet-5-5',
  ]);
  expect(anthropicModelOptions([], 'claude-x')[0]).toBe('claude-x');
});

it('lists models with the opt-in browser header and caches the IDs per account', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockImplementation(() =>
      Promise.resolve(Response.json({ data: [{ id: 'claude-haiku-5-5' }, { id: 3 }] })),
    );
  vi.stubGlobal('fetch', fetch);
  await expect(fetchAnthropicModelIds('fixture-key')).resolves.toEqual(['claude-haiku-5-5']);
  const [url, init] = fetch.mock.calls[0]!;
  expect(url).toBe('https://api.anthropic.com/v1/models?limit=1000');
  expect(init).toMatchObject({
    method: 'GET',
    headers: {
      'x-api-key': 'fixture-key',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
  });
  const data = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
    },
  });
  writeAnthropicModelCache('a', ids, 1000);
  expect(readAnthropicModelCache('a', 2000)?.fresh).toBe(true);
  expect(readAnthropicModelCache('a', 1000 + 13 * 3600_000)?.fresh).toBe(false);
  expect(readAnthropicModelCache('b')).toBeNull();
});
