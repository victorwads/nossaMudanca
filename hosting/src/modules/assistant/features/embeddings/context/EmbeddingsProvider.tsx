import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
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
  type EmbeddingClient,
  type ModelState,
} from '../services/embeddingClient';
import { createFirestoreEmbeddingIndex } from '../services/firestoreEmbeddingIndex';
import { readEmbeddingSources } from '../services/firestoreSourceReader';
import { whenIdle } from '../services/idle';
import { createIndexQueue, type IndexQueue, type IndexStatus } from '../services/indexQueue';
import { EmbeddingsContext, IDLE_STATUS, type EmbeddingsContextValue } from './embeddingsContext';

/** Nova passada da fila (só cache local, sem custo de leitura). */
const RUN_EVERY_MS = 3 * 60 * 1000;
/** Releitura do servidor (pega descrições/transcrições feitas pela IA em outro lugar). */
const FRESH_EVERY_MS = 60 * 60 * 1000;
/** O consumo é somado em memória e gravado de tempos em tempos (menos escritas). */
const USAGE_FLUSH_MS = 20 * 1000;

const MODEL_REF = { id: EMBEDDING_MODEL.id, dims: EMBEDDING_MODEL.dims };

/**
 * Fila de embeddings da mudança atual: com a IA e a busca no aparelho ligadas (e o download
 * aceito neste aparelho), compara as entidades com o índice e processa o que falta, ao abrir
 * o app e a cada poucos minutos, quando o navegador está ocioso.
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
    ai.modelConsent &&
    firebase !== null &&
    moveId !== null &&
    moveId !== LOCAL_MOVE_ID;

  const [status, setStatus] = useState<IndexStatus>(IDLE_STATUS);
  const [model, setModel] = useState<ModelState>({ status: 'idle' });
  const [paused, setPaused] = useState(aiDeviceStorage.isIndexPaused);
  const [index, setIndex] = useState<ReadonlyMap<string, EmbeddingEntry>>(new Map());
  const indexRef = useRef<ReadonlyMap<string, EmbeddingEntry>>(index);
  const queueRef = useRef<IndexQueue | null>(null);
  const clientRef = useRef<EmbeddingClient | null>(null);
  const usageRef = useRef<((requests: number, tokens: number) => void) | null>(null);
  const pausedRef = useRef(paused);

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

    const queue = createIndexQueue(
      {
        readSources: (fresh) => readEmbeddingSources(firebase.db, moveId, fresh),
        index: () => indexRef.current,
        embedDocuments: (texts) => client.embedDocuments(texts),
        save: store.save,
        remove: store.remove,
        recordUsage: ({ requests, tokens }) => {
          pending.requests += requests;
          pending.tokens += tokens;
        },
        now: () => new Date().toISOString(),
        yieldToIdle: () => whenIdle(),
      },
      MODEL_REF,
      setStatus,
      { paused: pausedRef.current },
    );
    queueRef.current = queue;

    let lastFresh = 0;
    const schedule = () => {
      if (document.visibilityState === 'hidden') return;
      void whenIdle(5000).then(() => {
        const fresh = Date.now() - lastFresh > FRESH_EVERY_MS;
        if (disposed || pausedRef.current || document.visibilityState === 'hidden') return;
        if (fresh) lastFresh = Date.now();
        return queue.run({ fresh });
      });
    };

    let started = false;
    const unsubscribe = store.subscribe(
      (entries) => {
        indexRef.current = entries;
        setIndex(entries);
        // Só planeja depois de conhecer o índice (senão tudo pareceria pendente).
        if (!started) {
          started = true;
          schedule();
        }
      },
      () => setStatus({ ...IDLE_STATUS, phase: 'error' }),
    );
    const timer = window.setInterval(schedule, RUN_EVERY_MS);
    const usageTimer = window.setInterval(flushUsage, USAGE_FLUSH_MS);

    return () => {
      disposed = true;
      queue.stop();
      unsubscribe();
      unregisterQueryEmbedder();
      window.clearInterval(timer);
      window.clearInterval(usageTimer);
      flushUsage();
      client.dispose();
      queueRef.current = null;
      clientRef.current = null;
      usageRef.current = null;
      indexRef.current = new Map();
      setIndex(new Map());
      setStatus(IDLE_STATUS);
      setModel({ status: 'idle' });
    };
  }, [active, firebase, moveId, uid]);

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
    queueRef.current?.resume();
  }, []);
  const reindexAll = useCallback(() => {
    void queueRef.current?.reindexAll();
  }, []);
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
      paused,
      pause,
      resume,
      reindexAll,
      indexSize: index.size,
      indexBytes,
      search,
    }),
    [active, status, model, paused, pause, resume, reindexAll, index, indexBytes, search],
  );
  return <EmbeddingsContext.Provider value={value}>{children}</EmbeddingsContext.Provider>;
}
