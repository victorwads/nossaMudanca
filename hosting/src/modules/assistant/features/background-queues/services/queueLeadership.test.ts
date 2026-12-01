import { expect, it, vi } from 'vitest';
import { AI_QUEUE_LOCK, requestQueueLeadership, type QueueLease } from './queueLeadership';

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

it('uses one exclusive lock and only releases it after in-flight cancellation has drained', async () => {
  const ends = deferred<undefined>();
  const started = deferred<QueueLease>();
  const nextTab = vi.fn<(lease: QueueLease) => void>();
  let pending = Promise.resolve();
  const request = vi.fn((_name: string, _options: LockOptions, callback: () => Promise<void>) => {
    pending = pending.then(callback);
    return pending;
  });
  const locks = { request } as unknown as LockManager;
  const first = new AbortController();
  const second = new AbortController();
  const a = requestQueueLeadership(locks, first.signal, started.resolve);
  const lease = await started.promise;
  const job = lease.run(() => ends.promise);
  const b = requestQueueLeadership(locks, second.signal, nextTab);
  await Promise.resolve();
  expect(nextTab).not.toHaveBeenCalled();
  first.abort();
  await expect(lease.run(() => Promise.resolve())).rejects.toMatchObject({ name: 'AbortError' });
  expect(nextTab).not.toHaveBeenCalled();
  ends.resolve(undefined);
  await job;
  await a;
  await Promise.resolve();
  expect(nextTab).toHaveBeenCalledOnce();
  expect(request.mock.calls.map(([name]) => name)).toEqual([AI_QUEUE_LOCK, AI_QUEUE_LOCK]);
  second.abort();
  await b;
});
