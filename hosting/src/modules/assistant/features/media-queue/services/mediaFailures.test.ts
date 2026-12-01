import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMediaFailureStore, nextMediaFailure, type MediaFailures } from './mediaFailures';
import { mediaQueueProgress, runMediaQueue } from './mediaQueue';

afterEach(() => vi.unstubAllGlobals());

describe('clearing media queue failures', () => {
  it.each(['photo', 'audio'] as const)(
    'clears all %s failure details and retries only in this scope',
    async (scope) => {
      const values = new Map<string, string>();
      vi.stubGlobal('window', {
        localStorage: {
          getItem: (key: string) => values.get(key) ?? null,
          setItem: (key: string, value: string) => values.set(key, value),
          removeItem: (key: string) => values.delete(key),
        },
      });
      const store = createMediaFailureStore(scope, 'same-move');
      const other = createMediaFailureStore(scope === 'photo' ? 'audio' : 'photo', 'same-move');
      const otherMove = createMediaFailureStore(scope, 'other-move');
      const failures: MediaFailures = new Map([
        ['exhausted', nextMediaFailure('download', 4, 0, 'old detail')],
        ['backoff', nextMediaFailure('decode', 2, 0, 'old detail too')],
      ]);
      for (const target of [store, other, otherMove]) target.save(failures);
      expect(mediaQueueProgress(store.load())).toMatchObject({ failed: 2, exhausted: 1 });
      store.clear();
      expect(mediaQueueProgress(store.load())).toMatchObject({
        failed: 0,
        exhausted: 0,
        reasons: {},
        failureItems: [],
        retryAt: null,
      });
      expect(other.load()).toEqual(failures);
      expect(otherMove.load()).toEqual(failures);
      await runMediaQueue({
        list: () =>
          Promise.resolve({ items: [{ path: 'exhausted' }, { path: 'backoff' }], complete: true }),
        analyze: () => Promise.reject(new Error('new failure')),
        save: vi.fn(),
        signal: new AbortController().signal,
        report: vi.fn(),
        failures: store.load(),
        persist: store.save,
        now: () => 0,
      });
      for (const failure of store.load().values()) {
        expect(failure).toEqual({
          reason: 'nano',
          detail: 'Error: new failure',
          attempts: 1,
          retryAt: 60_000,
        });
      }
      expect(store.load().size).toBe(2);
    },
  );
});
