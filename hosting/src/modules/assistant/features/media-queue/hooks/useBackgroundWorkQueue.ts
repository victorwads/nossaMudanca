import { useEffect, useMemo, useRef, useState } from 'react';
import { useQueueLeadership } from '../../background-queues/context/queueLeadershipContext';
import { useQueueChannel } from '../../background-queues/hooks/useQueueChannel';
import { observeQueueReplica } from '../../background-queues/services/observeQueueReplica';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { getFirebase } from '@/shared/config/firebase';
import { createMediaFailureStore } from '../services/mediaFailures';
import { mediaQueueProgress, runMediaQueue, type MediaQueueProgress } from '../services/mediaQueue';

function isPaused(key: string) {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

type FirebaseServices = NonNullable<ReturnType<typeof getFirebase>>;
export interface BackgroundProcessor<Item extends { path: string; reprocessId?: string }, Result> {
  scope: 'photo' | 'audio' | 'review';
  createRepository: (
    firebase: FirebaseServices,
    moveId: string,
    uid: string,
  ) => {
    list: (signal: AbortSignal) => Promise<{ items: Item[]; complete: boolean }>;
    analyze: (item: Item, signal: AbortSignal) => Promise<Result>;
    save: (item: Item, result: Result, signal: AbortSignal) => Promise<void>;
  };
  timeoutMs?: number;
}

export function useBackgroundWorkQueue<Item extends { path: string; reprocessId?: string }, Result>(
  processor: BackgroundProcessor<Item, Result>,
  uid: string | null,
  enabled: boolean,
  ready: boolean,
  attemptWithoutModel = false,
) {
  const { current } = useMoves();
  const moveId = current?.id === LOCAL_MOVE_ID ? null : current?.id;
  const firebase = getFirebase();
  const pauseKey = `nossaMudanca.ai.${processor.scope}sPaused`;
  const [paused, setPaused] = useState(() => isPaused(pauseKey));
  const [state, setState] = useState<{ key: string; progress: MediaQueueProgress } | null>(null);
  const running = useRef<AbortController | null>(null);
  const retry = useRef<(() => void) | null>(null);
  const key = JSON.stringify([uid, moveId]);
  const store = useMemo(
    () => createMediaFailureStore(processor.scope, key),
    [processor.scope, key],
  );

  const lease = useQueueLeadership();
  const [saved, setSaved] = useState(() => ({ key, progress: mediaQueueProgress(store.load()) }));
  const savedProgress = useMemo(() => mediaQueueProgress(store.load()), [store]);
  const pendingReset = useRef<{ key: string; retry: boolean } | null>(null);
  const [restart, setRestart] = useState(0);
  const canControl = Boolean(enabled && uid && moveId && firebase && 'locks' in navigator);
  const runnable = canControl && !paused && ready;
  const progress =
    state?.key === key ? state.progress : saved.key === key ? saved.progress : savedProgress;
  const bus = useQueueChannel<
    MediaQueueProgress,
    { type: 'retry' } | { type: 'clear'; retry: boolean }
  >(canControl ? `${processor.scope}:${key}` : null, (message, respond) => {
    if (message.type === 'hello' && lease) respond({ type: 'progress', value: progress });
    else if (message.type === 'progress' && !lease) setState({ key, progress: message.value });
    else if (message.type === 'command' && lease) {
      if (message.value.type === 'clear') clearLocal(message.value.retry);
      else retry.current?.();
    }
  });

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === pauseKey || event.key === null) setPaused(isPaused(pauseKey));
      if (event.key === store.storageKey || event.key === null) {
        setSaved({ key, progress: mediaQueueProgress(store.load()) });
      }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [key, pauseKey, store]);

  useEffect(() => {
    if (!canControl || !lease || !firebase || !moveId || !uid) return;
    const controller = new AbortController();
    running.current = controller;
    const signal = AbortSignal.any([controller.signal, lease.signal]);
    const runUnderLease = lease.run;
    const cancelled = () => signal.aborted;
    const repository = processor.createRepository(firebase, moveId, uid);
    const reset = pendingReset.current?.key === key ? pendingReset.current : null;
    pendingReset.current = null;
    let timer: number | undefined;
    // Progress across the passes of this run (each saved item wakes the queue again).
    const session = { processed: 0 };
    let busy = false;
    let dirty = false;
    let manual = false;
    let scheduled = false;
    const publish = (value: MediaQueueProgress) => {
      if (signal.aborted) return;
      setState({ key, progress: value });
      bus.current?.postMessage({ type: 'progress', value });
    };
    const wake = (retryNow = false) => {
      if (signal.aborted) return;
      dirty = true;
      manual ||= retryNow;
      if (busy || scheduled) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (!signal.aborted) void run();
      });
    };
    const wakeIfDirty = () => {
      if (dirty) wake();
    };
    async function run() {
      if (!dirty || busy || signal.aborted) return;
      window.clearTimeout(timer);
      const retryNow = manual;
      dirty = false;
      manual = false;
      busy = true;
      // Always discover from the replica, even when waiting for the model or paused.
      const execute =
        !paused && navigator.onLine && (runnable || (attemptWithoutModel && retryNow));
      try {
        const retryAt = await runUnderLease(() =>
          runMediaQueue({
            ...repository,
            ...(processor.timeoutMs ? { timeoutMs: processor.timeoutMs } : {}),
            signal,
            retryNow,
            execute,
            failures: store.load(),
            persist: (failures) => store.save(failures),
            report: publish,
            session,
          }),
        );
        if (!cancelled() && execute && retryAt !== null)
          timer = window.setTimeout(() => wake(), Math.max(1000, retryAt - Date.now()));
      } catch {
        // A lease can be superseded before the pass starts.
      } finally {
        busy = false;
        wakeIfDirty();
      }
    }
    const unobserve = observeQueueReplica(firebase.db, moveId, processor.scope, wake);
    const online = () => wake();
    window.addEventListener('online', online);
    window.addEventListener('offline', online);
    retry.current = () => wake(true);
    if (!reset || reset.retry) wake(reset?.retry);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', online);
      unobserve();
      if (running.current === controller) {
        running.current = null;
        retry.current = null;
      }
    };
  }, [
    attemptWithoutModel,
    bus,
    canControl,
    firebase,
    key,
    lease,
    moveId,
    paused,
    processor,
    restart,
    runnable,
    store,
    uid,
  ]);

  function clearLocal(retryImmediately: boolean) {
    if (!uid || !moveId) return;
    running.current?.abort();
    retry.current = null;
    store.clear();
    const value = mediaQueueProgress(new Map(), 'idle', progress.total - progress.processed);
    setState({ key, progress: value });
    bus.current?.postMessage({ type: 'progress', value });
    pendingReset.current = { key, retry: retryImmediately && canControl && !paused };
    setRestart((version) => version + 1);
  }

  return {
    paused,
    canControl,
    hasMove: Boolean(moveId),
    scopeKey: key,
    progress,
    clearErrors: (retry: boolean) => {
      if (lease) clearLocal(retry);
      else bus.current?.postMessage({ type: 'command', value: { type: 'clear', retry } });
    },
    retryNow: () => {
      if (lease) retry.current?.();
      else bus.current?.postMessage({ type: 'command', value: { type: 'retry' } });
    },
    toggle: () => {
      if (!canControl) return;
      const next = !paused;
      if (next) running.current?.abort();
      setPaused(next);
      try {
        if (next) window.localStorage.setItem(pauseKey, '1');
        else window.localStorage.removeItem(pauseKey);
      } catch {
        /* Pause still applies for this visit. */
      }
    },
  };
}
