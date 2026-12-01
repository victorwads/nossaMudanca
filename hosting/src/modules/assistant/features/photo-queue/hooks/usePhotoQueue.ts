import { useEffect, useRef, useState } from 'react';
import { getBlob, ref } from 'firebase/storage';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { getFirebase } from '@/shared/config/firebase';
import { NANO_MODEL, NANO_PROVIDER } from '../../nano/services/nanoModel';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import { analyzePhoto } from '../services/analyzePhoto';
import { createLocalPhotoRepository } from '../services/localPhotoRepository';
import { createPhotoFailureStore, PhotoProcessingError } from '../services/photoFailures';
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

/** Runs only while AI settings are open. Pause/navigation abort outstanding work. */
export function usePhotoQueue(
  uid: string | null,
  enabled: boolean,
  allowCloud: boolean,
  imageReady: boolean,
  language: string,
) {
  const { current } = useMoves();
  const moveId = current?.id === LOCAL_MOVE_ID ? null : current?.id;
  const firebase = getFirebase();
  const [paused, setPaused] = useState(isPaused);
  const [state, setState] = useState<{ key: string; progress: PhotoQueueProgress } | null>(null);
  const running = useRef<AbortController | null>(null);
  const retry = useRef<(() => void) | null>(null);
  const key = JSON.stringify([uid, moveId]);
  const localImageReady = useRef(imageReady);
  useEffect(() => {
    localImageReady.current = imageReady;
  }, [imageReady]);
  const canControl = Boolean(enabled && uid && moveId && firebase);
  useEffect(() => {
    if (!canControl || paused || !firebase || !moveId || !uid) return;
    const controller = new AbortController();
    running.current = controller;
    const { signal } = controller;
    const repository = createLocalPhotoRepository(firebase.db, moveId);
    const usage = createAiUsageService(firebase.db, uid);
    const store = createPhotoFailureStore(key);
    let timer: number;
    let busy = false;
    const run = (retryNow: boolean) => {
      if (signal.aborted || busy) return;
      window.clearTimeout(timer);
      // Gate only the start of a pass. Losing Nano mid-pass is handled per photo.
      if (!retryNow && !allowCloud && !localImageReady.current) {
        timer = window.setTimeout(() => run(false), 3000);
        return;
      }
      busy = true;
      void runPhotoQueue({
        ...repository,
        signal,
        retryNow,
        failures: store.load(),
        persist: (failures) => store.save(failures),
        report: (progress) => setState({ key, progress }),
        analyze: async (photo, abort) => {
          let file: Blob;
          try {
            file = await getBlob(ref(firebase.storage, photo.storagePath), LIMIT);
          } catch (error) {
            throw new PhotoProcessingError('download', error);
          }
          abort.throwIfAborted();
          const result = await analyzePhoto(
            firebase.app,
            file.slice(0, file.size, photo.contentType),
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
                kind: 'generate',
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
    timer = window.setTimeout(() => run(false), 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      if (running.current === controller) {
        running.current = null;
        retry.current = null;
      }
    };
  }, [allowCloud, canControl, firebase, key, language, moveId, paused, uid]);

  return {
    paused,
    canControl,
    hasMove: Boolean(moveId),
    progress: state?.key === key ? state.progress : null,
    retryNow: () => retry.current?.(),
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
