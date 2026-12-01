import { useEffect, useMemo, useRef, useState } from 'react';
import { getBlob, ref } from 'firebase/storage';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import type { Firestore } from 'firebase/firestore';
import type { FirebaseApp } from 'firebase/app';
import { getFirebase } from '@/shared/config/firebase';
import { NANO_MODEL, NANO_PROVIDER } from '../../nano/services/nanoModel';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import { createMediaFailureStore, MediaProcessingError } from '../services/mediaFailures';
import { mediaQueueProgress, runMediaQueue, type MediaQueueProgress } from '../services/mediaQueue';

const INTERVAL = 180_000;
const LIMIT = 100 * 1024 * 1024;

function isPaused(key: string) {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

interface Candidate {
  path: string;
  storagePath: string;
  contentType: string;
}
interface MediaProcessor<Item extends Candidate, Result extends { model: string }> {
  scope: 'photo' | 'audio';
  createRepository: (
    db: Firestore,
    moveId: string,
  ) => {
    list: (signal: AbortSignal) => Promise<Item[]>;
    save: (item: Item, result: Result, signal: AbortSignal) => Promise<void>;
  };
  process: (
    app: FirebaseApp,
    blob: Blob,
    language: string,
    allowCloud: boolean,
    signal: AbortSignal,
  ) => Promise<Result>;
  timeoutMs?: number;
}

/** Runs only while AI settings are open. Pause/navigation abort outstanding work. */
export function useMediaQueue<Item extends Candidate, Result extends { model: string }>(
  processor: MediaProcessor<Item, Result>,
  uid: string | null,
  enabled: boolean,
  allowCloud: boolean,
  ready: boolean,
  language: string,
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
  const savedProgress = useMemo(() => mediaQueueProgress(store.load()), [store]);
  const [restart, setRestart] = useState(0);
  const pendingReset = useRef<{ key: string; retry: boolean } | null>(null);
  const localReady = useRef(ready);
  useEffect(() => {
    localReady.current = ready;
  }, [ready]);
  const canControl = Boolean(enabled && uid && moveId && firebase);
  useEffect(() => {
    if (!canControl || paused || !firebase || !moveId || !uid) return;
    const controller = new AbortController();
    running.current = controller;
    const { signal } = controller;
    const repository = processor.createRepository(firebase.db, moveId);
    const usage = createAiUsageService(firebase.db, uid);
    const reset = pendingReset.current?.key === key ? pendingReset.current : null;
    pendingReset.current = null;
    let timer: number;
    let busy = false;
    const run = (retryNow: boolean) => {
      if (signal.aborted || busy) return;
      window.clearTimeout(timer);
      // Gate automatic passes only; a manual retry can collect diagnostics.
      if (!retryNow && !allowCloud && !localReady.current) {
        timer = window.setTimeout(() => run(false), 3000);
        return;
      }
      busy = true;
      void runMediaQueue({
        ...repository,
        ...(processor.timeoutMs ? { timeoutMs: processor.timeoutMs } : {}),
        signal,
        retryNow,
        failures: store.load(),
        persist: (failures) => store.save(failures),
        report: (progress) => setState({ key, progress }),
        analyze: async (item, abort) => {
          let file: Blob;
          try {
            file = await getBlob(ref(firebase.storage, item.storagePath), LIMIT);
          } catch (error) {
            throw new MediaProcessingError('download', error);
          }
          abort.throwIfAborted();
          const result = await processor.process(
            firebase.app,
            file.slice(0, file.size, item.contentType),
            language,
            allowCloud,
            abort,
          );
          abort.throwIfAborted();
          if (result.model === NANO_MODEL) {
            usage.record(
              {
                provider: NANO_PROVIDER,
                model: NANO_MODEL,
                kind: processor.scope === 'photo' ? 'generate' : 'transcription',
                requests: 1,
                inputTokens: 0,
              },
              new Date(),
            );
          }
          return result;
        },
      })
        .then((retryAt) => {
          if (!signal.aborted) {
            const delay =
              retryAt === null
                ? INTERVAL
                : Math.max(1000, Math.min(INTERVAL, retryAt - Date.now()));
            timer = window.setTimeout(() => run(false), delay);
          }
        })
        .finally(() => {
          busy = false;
        });
    };
    retry.current = () => run(true);
    timer = window.setTimeout(
      () => run(reset?.retry ?? false),
      reset?.retry === false ? INTERVAL : 0,
    );
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      if (running.current === controller) {
        running.current = null;
        retry.current = null;
      }
    };
  }, [
    allowCloud,
    canControl,
    firebase,
    key,
    language,
    moveId,
    paused,
    processor,
    restart,
    store,
    uid,
  ]);

  return {
    paused,
    canControl,
    hasMove: Boolean(moveId),
    scopeKey: key,
    progress: state?.key === key ? state.progress : savedProgress,
    clearErrors: (retryImmediately: boolean) => {
      if (!uid || !moveId) return;
      // Prevent an outstanding pass from recording a failure after the reset.
      running.current?.abort();
      retry.current = null;
      store.clear();
      setState({ key, progress: mediaQueueProgress(new Map()) });
      pendingReset.current = { key, retry: retryImmediately && canControl && !paused };
      setRestart((version) => version + 1);
    },
    retryNow: () => retry.current?.(),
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
