import { describe, expect, it } from 'vitest';
import { runMediaQueue, type MediaQueueProgress } from './mediaQueue';

describe('media queue progress across passes', () => {
  it('keeps counting when a saved item wakes the queue mid-run', async () => {
    const session = { processed: 0 };
    const reports: MediaQueueProgress[] = [];
    let pending = ['a', 'b', 'c'];
    const pass = () =>
      runMediaQueue({
        list: () => Promise.resolve({ items: pending.map((path) => ({ path })), complete: true }),
        analyze: () => Promise.resolve('ok'),
        save: (item) => {
          pending = pending.filter((path) => path !== item.path);
          return Promise.resolve();
        },
        signal: new AbortController().signal,
        report: (value) => reports.push(value),
        failures: new Map(),
        persist: () => undefined,
        session,
      });
    // First pass handles one item, then a new item arrives and a second pass starts.
    pending = ['a'];
    await pass();
    pending = ['b', 'c'];
    await pass();
    expect(reports.at(-1)).toMatchObject({ processed: 3, total: 3, phase: 'done' });
    // An empty pass ends the run; the next one counts from zero again.
    pending = [];
    await pass();
    pending = ['d'];
    await pass();
    expect(reports.at(-1)).toMatchObject({ processed: 1, total: 1 });
  });
});
