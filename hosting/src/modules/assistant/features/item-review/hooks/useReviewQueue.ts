import type { ToolContext } from '@nossa-mudanca/app-tools';
import { useEffect, useMemo, useRef, useState } from 'react';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { getFirebase } from '@/shared/config/firebase';
import { useTranslation } from '@/shared/i18n';
import { useQueueLeadership } from '../../background-queues/context/queueLeadershipContext';
import { observeQueueReplica } from '../../background-queues/services/observeQueueReplica';
import { useAssistantRuns } from '../../chat/context/assistantRunsContext';
import type { ChatProviderId } from '../../chat/models/chatProvider';
import { presentChatError } from '../../chat/screens/chatErrorPresentation';
import { createChatProviders } from '../../chat/services/chatProviders';
import { createChatTools } from '../../chat/services/chatTools';
import { createConversationRepository } from '../../chat/services/conversationRepository';
import { useNanoStatus } from '../../nano/hooks/useNanoStatus';
import { nanoToolCallingEnabled } from '../../nano/services/nanoTools';
import { useAnthropicDevice } from '../../anthropic/hooks/useAnthropicDevice';
import { useOpenAiDevice } from '../../openai/hooks/useOpenAiDevice';
import { useAiSettings } from '../../settings/context/aiSettingsContext';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import { createWebAppTools } from '../../webmcp/services/webAppTools';
import { createStorageMediaFiles } from '../../webmcp/services/webMediaFiles';
import { readyBox } from '../models/reviewPlanner';
import { reviewProviders } from '../models/reviewProviders';
import { readPendingReviews } from '../services/readPendingReviews';
import {
  createReviewController,
  EMPTY_REVIEW_STATE,
  failureViews,
  type ReviewQueueState,
} from '../services/reviewController';
import { startReviewConversation } from '../services/reviewConversation';
import { createReviewFailureStore } from '../services/reviewFailureStore';

const PAUSE_KEY = 'nossaMudanca.ai.reviewsPaused';

function isPaused() {
  try {
    return window.localStorage.getItem(PAUSE_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Automatic item review: a normal assistant conversation with tools, run in the background by the
 * same runner as the chat, for boxes whose media is fully processed. Several can run at once and
 * each one is listed with the other conversations.
 */
export function useReviewQueue(locale: string) {
  const { uid, settings } = useAiSettings();
  const openAi = useOpenAiDevice(uid);
  const anthropic = useAnthropicDevice(uid);
  const { current } = useMoves();
  const moveId = current && current.id !== LOCAL_MOVE_ID ? current.id : null;
  const firebase = getFirebase();
  const runs = useAssistantRuns();
  const lease = useQueueLeadership();
  const { scoped: chat } = useTranslation((translation) => translation.assistant.chat);
  const { scoped: copy } = useTranslation((translation) => translation.assistant.settings);
  const enabled = settings.enabled && settings.itemReviewEnabled;
  const local = useNanoStatus('text', enabled, false);
  const selected =
    settings.itemReviewProvider === 'chat' ? settings.textProvider : settings.itemReviewProvider;
  const hasOpenAiKey = Boolean(openAi.apiKey);
  const hasAnthropicKey = Boolean(anthropic.apiKey);
  const nanoReady = local?.state === 'available';
  const routing = useMemo(
    () =>
      reviewProviders({
        selected,
        nanoReady,
        nanoTools: nanoToolCallingEnabled(),
        hasOpenAiKey,
        hasAnthropicKey,
      }),
    [selected, nanoReady, hasOpenAiKey, hasAnthropicKey],
  );
  const scopeKey = JSON.stringify([uid, moveId]);
  const store = useMemo(() => createReviewFailureStore(scopeKey), [scopeKey]);
  const [paused, setPaused] = useState(isPaused);
  const [live, setLive] = useState<{ key: string; value: ReviewQueueState } | null>(null);
  const [savedVersion, setSavedVersion] = useState(0);
  const controllerRef = useRef<ReturnType<typeof createReviewController> | null>(null);
  const canControl = Boolean(enabled && uid && moveId && firebase);
  const order = routing.order;
  const orderKey = order.join(',');
  const allBoxes = settings.itemReviewAllBoxes;
  // Values read when a review starts; kept in a ref so new object identities do not restart the
  // controller (a restart cancels the running review conversations).
  const latest = useRef({ order, openAi, anthropic, locale, copy, chat, selected });
  useEffect(() => {
    latest.current = { order, openAi, anthropic, locale, copy, chat, selected };
  });

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === PAUSE_KEY || event.key === null) setPaused(isPaused());
      if (event.key === store.storageKey || event.key === null) setSavedVersion((v) => v + 1);
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, [store]);

  useEffect(() => {
    if (!canControl || !lease || !firebase || !uid || !moveId) return;
    const abort = new AbortController();
    const signal = AbortSignal.any([abort.signal, lease.signal]);
    const ctx: ToolContext = { uid };
    const port = createWebAppTools({
      db: firebase.db,
      files: createStorageMediaFiles(firebase.storage, firebase.db),
    });
    const tools = createChatTools(port, ctx, moveId);
    const repository = createConversationRepository(firebase.db, uid, moveId);
    const usage = createAiUsageService(firebase.db, uid);
    const controller = createReviewController({
      list: async (listSignal) => {
        const result = await readPendingReviews(
          firebase.db,
          moveId,
          listSignal,
          undefined,
          undefined,
          allBoxes ? undefined : uid,
        );
        return { boxes: result.boxes.map(readyBox), complete: result.complete };
      },
      start: (codes) => {
        const { order, openAi, anthropic, locale, copy, chat, selected } = latest.current;
        const labels: Record<ChatProviderId, string> = {
          'gemini-nano-local': copy.providerNano,
          'google-ai-studio': copy.providerAiStudio,
          openai: copy.providerOpenAi,
          anthropic: copy.providerAnthropic,
        };
        return startReviewConversation(
          {
            runs,
            uid,
            moveId,
            repository,
            usage,
            tools,
            providers: (conversationId) =>
              createChatProviders(firebase.app, order, {
                openAi,
                anthropic,
                scope: JSON.stringify([uid, moveId, conversationId]),
              }),
            locale,
            title: copy.review.autoTitle,
            question: copy.review.autoQuestion,
            rejected: chat.tool.rejected,
            presentError: (error, aborted) =>
              presentChatError(error, aborted, chat.errors, labels, selected),
          },
          codes,
        );
      },
      failures: store,
      canRun: () => !paused && navigator.onLine && latest.current.order.length > 0,
      publish: (value) => setLive({ key: scopeKey, value }),
      signal,
      initialConversationId: store.loadConversation(),
    });
    controllerRef.current = controller;
    const unobserve = observeQueueReplica(firebase.db, moveId, 'review', () => controller.wake());
    const online = () => controller.wake();
    window.addEventListener('online', online);
    controller.wake();
    return () => {
      abort.abort();
      controller.dispose();
      unobserve();
      window.removeEventListener('online', online);
      if (controllerRef.current === controller) controllerRef.current = null;
    };
    // A new provider, key or scope restarts the controller; translations and locale do not.
  }, [
    canControl,
    lease,
    firebase,
    uid,
    moveId,
    runs,
    orderKey,
    openAi.apiKey,
    openAi.tier,
    openAi.model,
    anthropic.apiKey,
    anthropic.model,
    store,
    paused,
    scopeKey,
    allBoxes,
  ]);

  const saved = useMemo<ReviewQueueState>(
    () => ({
      ...EMPTY_REVIEW_STATE,
      failures: failureViews(store.load()),
      lastConversationId: store.loadConversation(),
    }),
    // savedVersion re-reads the device store after another tab changes it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [store, savedVersion],
  );
  const state = live?.key === scopeKey ? live.value : saved;
  const progress = {
    processed: state.reviewed,
    total: state.reviewed + state.pending,
    failed: state.failures.length,
  };

  return {
    enabled,
    ready: order.length > 0,
    blocked: routing.blocked,
    selected,
    hasOpenAiKey,
    hasAnthropicKey,
    paused,
    canControl,
    hasMove: Boolean(moveId),
    state,
    progress,
    retryNow: () => controllerRef.current?.wake(true),
    clearErrors: (retry: boolean) => {
      if (controllerRef.current) controllerRef.current.clear(retry);
      else store.clear();
      setSavedVersion((v) => v + 1);
    },
    toggle: () => {
      if (!canControl) return;
      const next = !paused;
      if (next) controllerRef.current?.cancelAll();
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
