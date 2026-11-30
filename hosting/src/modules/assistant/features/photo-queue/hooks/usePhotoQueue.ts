import { useEffect, useRef, useState } from 'react';
import { getBlob, ref } from 'firebase/storage';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { getFirebase } from '@/shared/config/firebase';
import { nanoStatus, NANO_MODEL, NANO_PROVIDER } from '../../nano/services/nanoModel';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import { analyzePhoto } from '../services/analyzePhoto';
import { createLocalPhotoRepository } from '../services/localPhotoRepository';
import { runPhotoQueue, type PhotoQueueProgress } from '../services/photoQueue';

const PAUSE_KEY = 'nossaMudanca.ai.photosPaused';
const INTERVAL = 180_000;
const LIMIT = 24 * 1024 * 1024;

function isPaused() {
  try {
    return window.localStorage.getItem(PAUSE_KEY) === '1';
  } catch {
    return false;
  }
}

/** Runs only while the AI settings tab is open. Closing it aborts outstanding inference. */
export function usePhotoQueue(
  uid: string | null,
  enabled: boolean,
  imageReady: boolean,
  language: string,
) {
  const { current } = useMoves();
  const moveId = current?.id === LOCAL_MOVE_ID ? null : current?.id;
  const firebase = getFirebase();
  const [paused, setPaused] = useState(isPaused);
  const [state, setState] = useState<{ key: string; progress: PhotoQueueProgress } | null>(null);
  const running = useRef<AbortController | null>(null);
  const key = JSON.stringify([uid, moveId]);
  const canControl = Boolean(enabled && imageReady && uid && moveId && firebase);
  useEffect(() => {
    if (!canControl || paused || !firebase || !moveId || !uid) return;
    const controller = new AbortController();
    running.current = controller;
    const { signal } = controller;
    const repository = createLocalPhotoRepository(firebase.db, moveId);
    const usage = createAiUsageService(firebase.db, uid);
    let timer: number;
    const run = () => {
      void runPhotoQueue({
        ...repository,
        signal,
        ready: async () => (await nanoStatus('image')).state === 'available',
        report: (progress) => setState({ key, progress }),
        analyze: async (photo, abort) => {
          const file = await getBlob(ref(firebase.storage, photo.storagePath), LIMIT);
          abort.throwIfAborted();
          const result = await analyzePhoto(
            firebase.app,
            file.slice(0, file.size, photo.contentType),
            language,
            abort,
          );
          usage.record(
            {
              provider: NANO_PROVIDER,
              model: NANO_MODEL,
              kind: 'generate',
              requests: 1,
              inputTokens: 0,
            },
            new Date(),
          );
          return result;
        },
      }).finally(() => {
        if (!signal.aborted) timer = window.setTimeout(run, INTERVAL);
      });
    };
    timer = window.setTimeout(run, 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      if (running.current === controller) running.current = null;
    };
  }, [canControl, firebase, key, language, moveId, paused, uid]);

  return {
    paused,
    canControl,
    hasMove: Boolean(moveId),
    progress: state?.key === key ? state.progress : null,
    toggle: () => {
      if (!canControl) return;
      const next = !paused;
      if (next) running.current?.abort();
      setPaused(next);
      try {
        if (next) window.localStorage.setItem(PAUSE_KEY, '1');
        else window.localStorage.removeItem(PAUSE_KEY);
      } catch {
        /* Pause still applies for this visit. */
      }
    },
  };
}
