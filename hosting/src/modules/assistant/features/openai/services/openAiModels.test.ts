import { afterEach, expect, it, vi } from 'vitest';
import {
  fetchOpenAiModelIds,
  latestLuna,
  openAiModelOptions,
  readOpenAiModelCache,
  selectableOpenAiModels,
  writeOpenAiModelCache,
} from './openAiModels';

afterEach(() => vi.unstubAllGlobals());
const ids = [
  'gpt-5.6-luna',
  'gpt-6-luna',
  'gpt-6.1-sol',
  'gpt-6-sol',
  'gpt-6.1-sol-healthcare',
  'gpt-6-luna-2026-01-01',
  'gpt-transcribe',
  'gpt-image-2',
  'text-embedding-3-small',
];

it('finds the newest Luna by version, not by string order', () => {
  expect(latestLuna(ids)).toBe('gpt-6-luna');
  expect(latestLuna([...ids, 'gpt-6.1-luna', 'gpt-10-luna'])).toBe('gpt-10-luna');
  expect(latestLuna(['gpt-6.1-luna', 'gpt-6.2-luna', 'gpt-6-luna'])).toBe('gpt-6.2-luna');
  expect(latestLuna(['gpt-6-sol'])).toBeNull();
});

it('offers only chat models, newest first inside each line', () => {
  expect(selectableOpenAiModels(ids)).toEqual([
    'gpt-6-luna',
    'gpt-5.6-luna',
    'gpt-6.1-sol',
    'gpt-6-sol',
  ]);
});

it('falls back to a small curated list and always includes the current choice', () => {
  expect(openAiModelOptions(null, 'gpt-6-luna')).toEqual(['gpt-6-luna', 'gpt-6-sol']);
  expect(openAiModelOptions([], 'gpt-7-luna')).toEqual(['gpt-7-luna', 'gpt-6-luna', 'gpt-6-sol']);
  expect(openAiModelOptions(ids, 'gpt-6-sol')[0]).toBe('gpt-6-luna');
});

it('lists models with the account key, without redirects, and rejects failures', async () => {
  const fetch = vi
    .fn<typeof globalThis.fetch>()
    .mockResolvedValueOnce(Response.json({ data: [{ id: 'gpt-6-luna' }, { id: 7 }] }))
    .mockResolvedValueOnce(new Response('{}', { status: 401 }));
  vi.stubGlobal('fetch', fetch);
  await expect(fetchOpenAiModelIds('fixture-key')).resolves.toEqual(['gpt-6-luna']);
  expect(fetch.mock.calls[0]?.[0]).toBe('https://api.openai.com/v1/models');
  expect(fetch.mock.calls[0]?.[1]).toMatchObject({
    headers: { Authorization: 'Bearer fixture-key' },
    redirect: 'error',
  });
  await expect(fetchOpenAiModelIds('fixture-key')).rejects.toThrow('401');
});

it('caches only the selectable IDs per account for a while', () => {
  const data = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
    },
  });
  expect(readOpenAiModelCache('a')).toBeNull();
  writeOpenAiModelCache('a', ids, 1000);
  expect(readOpenAiModelCache('a', 2000)).toEqual({
    ids: ['gpt-6-luna', 'gpt-5.6-luna', 'gpt-6.1-sol', 'gpt-6-sol'],
    fresh: true,
  });
  expect(readOpenAiModelCache('a', 1000 + 13 * 60 * 60 * 1000)?.fresh).toBe(false);
  expect(readOpenAiModelCache('b')).toBeNull();
  expect(readOpenAiModelCache(null)).toBeNull();
});
