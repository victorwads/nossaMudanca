import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { useQueueLeadership } from '../../background-queues/context/queueLeadershipContext';
import { useQueueChannel } from '../../background-queues/hooks/useQueueChannel';
import { observeQueueReplica } from '../../background-queues/services/observeQueueReplica';
import { getFirebase } from '@/shared/config/firebase';
import { useAiSettings } from '../../settings/context/aiSettingsContext';
import { embeddingsActive } from '../../settings/models/aiSettings';
import { aiDeviceStorage } from '../../settings/services/aiDeviceStorage';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import type { EmbeddingEntry } from '../models/embeddingIndex';
import { EMBEDDING_MODEL, LOCAL_PROVIDER } from '../models/embeddingModel';
import { estimateIndexBytes } from '../models/indexSize';
import { rankBySimilarity, type RankOptions } from '../models/similarity';
import { registerFurnitureSearch } from '../services/activeFurnitureSearch';
import { registerQueryEmbedder } from '../services/activeQueryEmbedding';
import {
  createEmbeddingClient,
  modelCache,
  type EmbeddingClient,
  type ModelState,
} from '../services/embeddingClient';
import { createFirestoreEmbeddingIndex } from '../services/firestoreEmbeddingIndex';
import { readEmbeddingSources } from '../services/firestoreSourceReader';
import { whenIdle } from '../services/idle';
import { createIndexQueue, type IndexQueue, type IndexStatus } from '../services/indexQueue';
import { EmbeddingsContext, IDLE_STATUS, type EmbeddingsContextValue } from './embeddingsContext';

/** O consumo é somado em memória e gravado de tempos em tempos (menos escritas). */
const USAGE_FLUSH_MS = 20 * 1000;

const MODEL_REF = { id: EMBEDDING_MODEL.id, dims: EMBEDDING_MODEL.dims };

/**
 * Fila de embeddings da mudança atual: com a IA e a busca no aparelho ligadas,
 * compara as entidades com o índice e processa o que falta ao abrir
 * o app e quando a réplica muda, na aba líder visível, quando o navegador está ocioso.
 */
export function EmbeddingsProvider({ children }: { children: ReactNode }) {
  const ai = useAiSettings();
  const moveId = useMoves().current?.id ?? null;
  const firebase = getFirebase();
  const uid = ai.uid;
  const active =
    ai.available &&
    uid !== null &&
    embeddingsActive(ai.settings) &&
    firebase !== null &&
    moveId !== null &&
    moveId !== LOCAL_MOVE_ID;

  const lease = useQueueLeadership();
  const key = JSON.stringify([uid, moveId]);
  const [statusState, setStatus] = useState<{ key: string; status: IndexStatus } | null>(null);
  const status = active && statusState?.key === key ? statusState.status : IDLE_STATUS;
  const [indexReady, setIndexReady] = useState<string | null>(null);
  const [model, setModel] = useState<ModelState>({ status: 'idle' });
  const [modelCached, setModelCached] = useState<{ key: string; cached: boolean } | null>(null);
  const [paused, setPaused] = useState(aiDeviceStorage.isIndexPaused);
  const [index, setIndex] = useState<ReadonlyMap<string, EmbeddingEntry>>(new Map());
  const indexRef = useRef<ReadonlyMap<string, EmbeddingEntry>>(index);
  const queueRef = useRef<IndexQueue | null>(null);
  const clientRef = useRef<EmbeddingClient | null>(null);
  const usageRef = useRef<((requests: number, tokens: number) => void) | null>(null);
  const pausedRef = useRef(paused);

  const reindexRef = useRef<(() => void) | null>(null);
  const bus = useQueueChannel<IndexStatus, 'reindex'>(
    active ? `index:${key}` : null,
    (message, respond) => {
      if (message.type === 'hello' && lease) respond({ type: 'progress', value: status });
      else if (message.type === 'progress' && !lease) setStatus({ key, status: message.value });
      else if (message.type === 'command' && lease) reindexRef.current?.();
    },
  );
  const resumeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!active) return;
    const store = createFirestoreEmbeddingIndex(firebase.db, moveId);
    const usage = createAiUsageService(firebase.db, uid);
    let disposed = false;
    const client = createEmbeddingClient((next) => {
      if (!disposed) setModel(next);
    });
    clientRef.current = client;
    const unregisterQueryEmbedder = registerQueryEmbedder(moveId, async (query) => {
      const { vector, tokens } = await client.embedQuery(query);
      if (disposed) return null;
      usageRef.current?.(1, tokens);
      return vector;
    });

    const pending = { requests: 0, tokens: 0 };
    const flushUsage = () => {
      if (pending.requests === 0 && pending.tokens === 0) return;
      usage.record(
        {
          provider: LOCAL_PROVIDER,
          model: EMBEDDING_MODEL.id,
          kind: 'embedding',
          requests: pending.requests,
          inputTokens: pending.tokens,
        },
        new Date(),
      );
      pending.requests = 0;
      pending.tokens = 0;
    };
    usageRef.current = (requests, tokens) => {
      pending.requests += requests;
      pending.tokens += tokens;
    };

    const unsubscribe = store.subscribe(
      (entries) => {
        indexRef.current = entries;
        setIndex(entries);
        setIndexReady(key);
      },
      () => {
        setIndexReady(null);
        setStatus({ key, status: { ...IDLE_STATUS, phase: 'error' } });
      },
    );
    const usageTimer = window.setInterval(flushUsage, USAGE_FLUSH_MS);

    return () => {
      disposed = true;
      unsubscribe();
      unregisterQueryEmbedder();
      window.clearInterval(usageTimer);
      flushUsage();
      client.dispose();
      clientRef.current = null;
      usageRef.current = null;
      indexRef.current = new Map();
      setIndex(new Map());
      setIndexReady(null);
      setModel({ status: 'idle' });
    };
  }, [active, firebase, key, moveId, uid]);

  // Antes de qualquer carregamento: abrir o modelo do cache a cada boot não é download.
  useEffect(() => {
    if (!active) return;
    let stale = false;
    void modelCache.isCached().then((cached) => {
      if (!stale) setModelCached({ key, cached });
    });
    return () => {
      stale = true;
    };
  }, [active, key]);

  useEffect(() => {
    if (!active || !lease || indexReady !== key) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, lease.signal]);
    const runUnderLease = lease.run;
    const cancelled = () => signal.aborted;
    const store = createFirestoreEmbeddingIndex(firebase.db, moveId);
    // A separate worker for indexing can be stopped immediately on leadership loss, without
    // interrupting an explicit search from this tab. Both reuse the persisted model files.
    const client = createEmbeddingClient((next) => {
      if (!signal.aborted) setModel(next);
    });
    let timer: number | undefined;
    let busy = false;
    let dirty = false;
    let reindex = false;
    let attempts = 0;
    let prepared = false;
    const queue = createIndexQueue(
      {
        readSources: () => readEmbeddingSources(firebase.db, moveId, signal),
        index: () => indexRef.current,
        embedDocuments: (texts) => {
          signal.throwIfAborted();
          return client.embedDocuments(texts);
        },
        save: (entries) => {
          signal.throwIfAborted();
          return store.save(entries);
        },
        remove: (keys) => {
          signal.throwIfAborted();
          return store.remove(keys);
        },
        recordUsage: ({ requests, tokens }) => usageRef.current?.(requests, tokens),
        now: () => new Date().toISOString(),
        yieldToIdle: () => whenIdle(2000, signal),
      },
      MODEL_REF,
      (next) => {
        if (!signal.aborted) {
          setStatus({ key, status: next });
          bus.current?.postMessage({ type: 'progress', value: next });
        }
      },
      { paused: pausedRef.current },
    );
    queueRef.current = queue;
    function schedule() {
      if (signal.aborted) return;
      dirty = true;
      if (busy) return;
      busy = true;
      void runUnderLease(async () => {
        await whenIdle(2000, signal);
        if (signal.aborted) return;
        dirty = false;
        window.clearTimeout(timer);
        if (reindex) {
          reindex = false;
          await queue.reindexAll();
        } else {
          await queue.run();
        }
        // Prepare even when the move is empty. The index and preflight share this worker.
        if (!prepared && !cancelled() && !pausedRef.current && queue.status().phase !== 'error') {
          prepared = await client.load().then(
            () => true,
            () => false,
          );
        }
        if (cancelled()) return;
        const failed = queue.status().phase === 'error' || !prepared;
        if (failed && !pausedRef.current && attempts < 3) {
          timer = window.setTimeout(schedule, 60_000 * 2 ** attempts++);
        } else if (!failed) attempts = 0;
      })
        .catch(() => undefined)
        .finally(() => {
          busy = false;
          if (dirty && !signal.aborted) schedule();
        });
    }
    const stopQueue = () => {
      queue.stop();
      client.dispose();
    };
    signal.addEventListener('abort', stopQueue, { once: true });
    reindexRef.current = () => {
      reindex = true;
      schedule();
    };
    resumeRef.current = () => {
      queue.resume({ schedule: false });
      schedule();
    };
    const unobserve = observeQueueReplica(firebase.db, moveId, 'index', schedule);
    window.addEventListener('online', schedule);
    schedule();
    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.removeEventListener('online', schedule);
      unobserve();
      if (queueRef.current === queue) {
        queueRef.current = null;
        reindexRef.current = null;
        resumeRef.current = null;
      }
    };
  }, [active, bus, firebase, indexReady, key, lease, moveId]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== aiDeviceStorage.indexPauseKey && event.key !== null) return;
      const next = aiDeviceStorage.isIndexPaused();
      pausedRef.current = next;
      setPaused(next);
      if (next) queueRef.current?.pause();
      else resumeRef.current?.();
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const pause = useCallback(() => {
    pausedRef.current = true;
    aiDeviceStorage.setIndexPaused(true);
    setPaused(true);
    queueRef.current?.pause();
  }, []);
  const resume = useCallback(() => {
    pausedRef.current = false;
    aiDeviceStorage.setIndexPaused(false);
    setPaused(false);
    resumeRef.current?.();
  }, []);
  const reindexAll = useCallback(() => {
    if (lease && !lease.signal.aborted) reindexRef.current?.();
    else bus.current?.postMessage({ type: 'command', value: 'reindex' });
  }, [bus, lease]);
  const search = useCallback(async (query: string, scope: RankOptions['scope'] = 'boxes') => {
    const client = clientRef.current;
    if (
      !client ||
      ![...indexRef.current.values()].some(
        ({ entity }) => (entity === 'furniture') === (scope === 'furniture'),
      )
    )
      return [];
    const { vector, tokens } = await client.embedQuery(query);
    if (client !== clientRef.current) return [];
    usageRef.current?.(1, tokens);
    return rankBySimilarity(vector, indexRef.current.values(), MODEL_REF, { scope });
  }, []);

  useEffect(() => {
    if (active) return registerFurnitureSearch(moveId, (query) => search(query, 'furniture'));
  }, [active, moveId, search]);

  const indexBytes = useMemo(() => estimateIndexBytes(index.values()), [index]);
  const value = useMemo<EmbeddingsContextValue>(
    () => ({
      active,
      status,
      model,
      modelCached: active && modelCached?.key === key ? modelCached.cached : null,
      paused,
      pause,
      resume,
      reindexAll,
      indexSize: index.size,
      indexBytes,
      search,
    }),
    [
      active,
      key,
      status,
      model,
      modelCached,
      paused,
      pause,
      resume,
      reindexAll,
      index,
      indexBytes,
      search,
    ],
  );
  return <EmbeddingsContext.Provider value={value}>{children}</EmbeddingsContext.Provider>;
}
