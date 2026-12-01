import { afterEach, expect, it, vi } from 'vitest';
import { parseOpenAiStorage, readOpenAiStorage, saveOpenAiStorage } from './openAiDeviceStorage';

afterEach(() => vi.unstubAllGlobals());
it('stores the key per signed-in user and can remove it without affecting another account', () => {
  const data = new Map<string, string>();
  vi.stubGlobal('window', {
    localStorage: {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    },
    dispatchEvent: vi.fn(),
  });
  expect(parseOpenAiStorage(readOpenAiStorage('a'))).toEqual({ apiKey: '', tier: 'flex' });
  expect(saveOpenAiStorage('a', { apiKey: 'fixture-a', tier: 'flex' })).toBe(true);
  expect(saveOpenAiStorage('b', { apiKey: 'fixture-b', tier: 'default' })).toBe(true);
  expect(readOpenAiStorage(null)).toBeNull();
  expect(saveOpenAiStorage('a', { apiKey: '', tier: 'flex' })).toBe(true);
  expect(readOpenAiStorage('a')).toBeNull();
  expect(parseOpenAiStorage(readOpenAiStorage('b'))).toEqual({
    apiKey: 'fixture-b',
    tier: 'default',
  });
});
