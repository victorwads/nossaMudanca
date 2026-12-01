import type { ToolContext } from '@nossa-mudanca/app-tools';
import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useAssistantRuns } from '../context/assistantRunsContext';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { settingsPaths, useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { useTranslation } from '@/shared/i18n';
import { useNanoStatus } from '../../nano/hooks/useNanoStatus';
import { nanoToolCallingEnabled } from '../../nano/services/nanoTools';
import { nanoNoticeKind } from '../../nano/services/nanoModel';
import { useOpenAiDevice } from '../../openai/hooks/useOpenAiDevice';
import { openAiModelOf } from '../../openai/services/openAiDeviceStorage';
import { useAnthropicDevice } from '../../anthropic/hooks/useAnthropicDevice';
import { anthropicModelOf } from '../../anthropic/services/anthropicConfig';
import { useAiSettings } from '../../settings/context/aiSettingsContext';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import { createWebAppTools } from '../../webmcp/services/webAppTools';
import { createStorageMediaFiles } from '../../webmcp/services/webMediaFiles';
import type { ChatEntry } from '../models/chatEntry';
import { conversationTokenBudget } from '../models/conversationTokens';
import { failedQuestion } from '../models/chatRetry';
import { mediaOrigin, type ChatMediaRef } from '../models/chatMedia';
import type { ChatProviderId, ChatSource } from '../models/chatProvider';
import type { ChatTool } from '../models/chatTurn';
import { availableChatModels, chatModelName, chatProviderOrder } from '../models/chatRouting';
import { historicalToolSummary, toolActivity } from '../models/toolActivity';
import { useConversationHistory } from './conversationHistory.viewmodel';
import { useConversationClosed } from './useConversationClosed';
import { createChatProviders } from '../services/chatProviders';
import { GEMINI_CHAT_MODEL } from '../services/firebaseAiChatProvider';
import { createChatTools } from '../services/chatTools';
import { useChatVoice } from '../voice/useChatVoice';
import { presentChatError } from './chatErrorPresentation';

export type AssistantAvailability = 'local' | 'disabled' | 'ready';

/**
 * Chat do assistente: conversas privadas por usuário e mudança no Firestore, Gemini pelo Firebase AI
 * Logic, ferramentas executadas localmente como o usuário (confirmando remoções) e
 * consumo somado em users/{uid}/aiUsage.
 */
export function useAssistantViewModel() {
  const { scoped: t, current: language } = useTranslation(
    (translation) => translation.assistant.chat,
  );
  const session = useSession();
  const { current: move } = useMoves();
  const ai = useAiSettings();
  const nanoText = useNanoStatus('text');
  const nanoImage = useNanoStatus('image');
  const user = session.status === 'signedIn' ? session.user : null;
  const uid = user?.uid ?? null;
  const moveId = move && move.id !== LOCAL_MOVE_ID ? move.id : null;
  const firebase = getFirebase();

  const { scoped: providerText } = useTranslation((translation) => translation.assistant.settings);
  const providerLabels = useMemo<Record<ChatProviderId, string>>(
    () => ({
      'gemini-nano-local': providerText.providerNano,
      'google-ai-studio': providerText.providerAiStudio,
      openai: providerText.providerOpenAi,
      anthropic: providerText.providerAnthropic,
    }),
    [providerText],
  );
  const historicalSourceLabels = new Map(Object.entries(providerLabels));
  const selected = ai.settings.textProvider;
  const openAi = useOpenAiDevice(uid);
  const hasOpenAiKey = Boolean(openAi.apiKey);
  const anthropic = useAnthropicDevice(uid);
  const hasAnthropicKey = Boolean(anthropic.apiKey);
  const nanoReady = nanoText?.state === 'available';
  const nanoTools = nanoToolCallingEnabled();
  const modelChoices = availableChatModels();
  const availability: AssistantAvailability =
    !uid || !moveId || !firebase ? 'local' : !ai.settings.enabled ? 'disabled' : 'ready';
  const historyVm = useConversationHistory(firebase?.db, uid, moveId);
  const runs = useAssistantRuns();
  const { key, routeId, repository, openSaved, create } = historyVm;
  const activeRun = useSyncExternalStore(runs.subscribe, () => runs.read(key));
  const conversation =
    historyVm.currentState === 'missing'
      ? null
      : activeRun?.busy
        ? activeRun.conversation
        : historyVm.conversation &&
            (!activeRun || historyVm.conversation.updatedAt > activeRun.conversation.updatedAt)
          ? historyVm.conversation
          : (activeRun?.conversation ?? historyVm.conversation);
  const busy = activeRun?.busy ?? false;
  const expired = useConversationClosed(conversation?.entries ?? [], busy);
  const closed = expired && availability === 'ready';
  const streaming = activeRun?.streaming ?? false;
  const approved = useSyncExternalStore(runs.subscribe, () => runs.approved(key));
  const voice = useChatVoice(language.locale, key, t.voice);
  const { sendStarted, speakNewReply, stopReading } = voice;
  const [draft, setDraft] = useState('');
  useEffect(() => {
    if (key) return runs.view(key);
  }, [key, runs]);
  useEffect(
    () =>
      runs.listenReply((runKey, id, text) => {
        if (runKey === key) speakNewReply(id, text);
      }),
    [key, runs, speakNewReply],
  );
  const providers = useMemo(
    () =>
      firebase && availability === 'ready'
        ? createChatProviders(
            firebase.app,
            chatProviderOrder(selected, nanoReady, false, false, hasOpenAiKey, hasAnthropicKey),
            {
              openAi,
              anthropic,
              scope: JSON.stringify([uid, moveId, conversation?.key ?? key]),
            },
          )
        : [],
    [
      firebase,
      availability,
      selected,
      nanoReady,
      openAi,
      anthropic,
      hasOpenAiKey,
      hasAnthropicKey,
      uid,
      moveId,
      conversation?.key,
      key,
    ],
  );
  const name = user?.displayName ?? null;
  const photoURL = user?.photoURL ?? null;
  const appToolSession = useMemo(() => {
    if (!firebase || !uid || !moveId) return null;
    const ctx: ToolContext = {
      uid,
      ...(name ? { name } : {}),
      ...(photoURL ? { photoURL } : {}),
    };
    const port = createWebAppTools({
      db: firebase.db,
      files: createStorageMediaFiles(firebase.storage, firebase.db),
    });
    return { port, ctx, moveId };
  }, [firebase, uid, moveId, name, photoURL]);
  const tools = useMemo<ChatTool[]>(() => {
    if (!appToolSession) return [];
    const { port, ctx, moveId } = appToolSession;
    return createChatTools(port, ctx, moveId, (tool, error) => {
      console.error('assistant', tool, error);
    });
  }, [appToolSession]);
  const resolveMedia = useCallback(
    async (path: string) => {
      if (!appToolSession) return null;
      const { port, ctx, moveId } = appToolSession;
      const ref: ChatMediaRef = { kind: path.includes('/audios/') ? 'audio' : 'photo', path };
      if (mediaOrigin(ref)?.moveId !== moveId) return null;
      return port.resolveMedia(ctx, path).catch(() => null);
    },
    [appToolSession],
  );

  const send = useCallback(
    (text: string, forceTools = false, readOnly = false) => {
      const question = text.trim();
      if (
        !question ||
        !conversation ||
        !key ||
        !repository ||
        !providers.length ||
        !firebase ||
        !uid ||
        availability !== 'ready' ||
        closed ||
        conversationTokenBudget(conversation.entries).reached
      )
        return;
      if (runs.isBusy(key)) return;
      const started = runs.start(key, {
        conversation,
        question,
        forceTools,
        readOnly,
        tools,
        create: !routeId,
        locale: language.locale,
        rejected: t.tool.rejected,
        providers: forceTools
          ? providers.filter(({ id }) =>
              chatProviderOrder(
                selected,
                nanoReady,
                true,
                nanoTools,
                hasOpenAiKey,
                hasAnthropicKey,
              ).includes(id),
            )
          : providers,
        presentError: (error, aborted) =>
          presentChatError(error, aborted, t.errors, providerLabels, selected),
        usage: createAiUsageService(firebase.db, uid),
        repository,
      });
      if (!started) return;
      sendStarted();
      setDraft('');
      if (!routeId) openSaved(key, conversation);
    },
    [
      conversation,
      key,
      repository,
      providers,
      firebase,
      uid,
      availability,
      closed,
      runs,
      tools,
      routeId,
      language.locale,
      t,
      selected,
      nanoReady,
      nanoTools,
      hasOpenAiKey,
      hasAnthropicKey,
      providerLabels,
      sendStarted,
      openSaved,
      setDraft,
    ],
  );

  const stop = useCallback(() => {
    if (key) runs.cancel(key);
    stopReading();
  }, [key, runs, stopReading]);
  const newConversation = useCallback(() => {
    if (!repository) return;
    setDraft('');
    create();
  }, [repository, create, setDraft]);
  const answer = (callId: string, decision: 'accept' | 'decline' | 'approve-conversation') => {
    if (key) runs.answer(key, callId, decision);
  };
  const suggestion = useCallback(
    (id: string) => {
      const found = t.suggestions.find((item) => item.id === id);
      if (found) send(found.prompt, true);
    },
    [send, t.suggestions],
  );

  const entries = conversation?.entries ?? [];
  const lastEntry = entries.at(-1);
  const tokenBudget = conversationTokenBudget(entries);
  const number = new Intl.NumberFormat(language.locale);
  const modelText = t.nextModel;
  const cloudModel = chatModelName(GEMINI_CHAT_MODEL);
  const cloudSummary = modelText.cloud(cloudModel);
  const nextProvider = providers[0]?.id;
  const nextModel =
    nextProvider === 'gemini-nano-local'
      ? nanoReady
        ? modelText.nano
        : modelText.nanoUnavailable
      : nextProvider === 'openai'
        ? hasOpenAiKey
          ? openAiModelOf(openAi)
          : t.errors.openAiKey
        : nextProvider === 'anthropic'
          ? hasAnthropicKey
            ? anthropicModelOf(anthropic)
            : t.errors.anthropicKey
          : cloudSummary;
  const modelLabels = {
    auto: providerText.providerAuto,
    openai: providerText.providerOpenAi,
    anthropic: providerText.providerAnthropic,
    'gemini-nano-local': modelText.nanoChoice,
    'google-ai-studio': providerText.providerAiStudio,
  };
  // Report the possible inference destinations, not just the first candidate in Auto.
  const hasNano = nextProvider === 'gemini-nano-local';
  const canUseCloud = providers.some(
    ({ id }) =>
      id === 'google-ai-studio' ||
      (id === 'openai' && hasOpenAiKey) ||
      (id === 'anthropic' && hasAnthropicKey),
  );
  const routeLabel =
    hasNano && canUseCloud
      ? modelText.routeFlexible
      : hasNano && nanoReady
        ? modelText.routeDevice
        : canUseCloud
          ? modelText.routeCloud
          : modelText.routeUnavailable;
  const detail =
    selected === 'openai'
      ? hasOpenAiKey
        ? openAi.tier === 'flex'
          ? providerText.byok.flexHint
          : providerText.byok.defaultHint
        : t.errors.openAiKey
      : selected === 'anthropic'
        ? hasAnthropicKey
          ? undefined
          : t.errors.anthropicKey
        : selected === 'auto' && canUseCloud
          ? nanoReady
            ? modelText.autoHint
            : hasOpenAiKey || hasAnthropicKey
              ? modelText.autoOpenAiHint
              : modelText.autoCloudHint
          : hasNano && nanoReady
            ? modelText.deviceHint
            : canUseCloud
              ? modelText.cloudHint
              : undefined;
  const modelOptions: { value: string; label: string }[] = modelChoices.map((value) => ({
    value,
    label: modelLabels[value],
  }));
  if (!modelOptions.some(({ value }) => value === selected)) {
    modelOptions.unshift({ value: selected, label: nextModel });
  }
  return {
    t,
    nanoNotice: nanoNoticeKind(nanoText, nanoImage),
    availability,
    model: {
      summary: nextModel,
      routeLabel,
      detail,
      flex: hasOpenAiKey && openAi.tier === 'flex' && providers.some(({ id }) => id === 'openai'),
      selected,
      options: modelOptions,
      select(value: string) {
        const next = modelChoices.find((choice) => choice === value);
        if (next && next !== selected && !busy && !voice.dictating) {
          ai.update({ textProvider: next });
        }
      },
    },
    settingsPath: settingsPaths.ai,
    responseSource: ({ provider, model }: ChatSource) =>
      t.responseSource(
        historicalSourceLabels.get(provider) ?? providerText.providerLegacyCloud,
        model,
      ),
    loading: historyVm.loading && !activeRun,
    history: {
      ...historyVm,
      writeError: historyVm.writeError || (activeRun?.writeError ?? false),
      remove: (id: string) => {
        runs.forget(JSON.stringify([uid, moveId, id]));
        historyVm.remove(id);
      },
    },
    locale: language.locale,
    closed,
    canSend: availability === 'ready' && conversation !== null && !tokenBudget.reached && !closed,
    tokenBudget: {
      ...tokenBudget,
      visible: conversation !== null,
      text: t.tokenBudget.amount(
        number.format(tokenBudget.total),
        number.format(tokenBudget.limit),
      ),
      details: [
        { label: t.tokenBudget.input, value: number.format(tokenBudget.usage.inputTokens) },
        { label: t.tokenBudget.output, value: number.format(tokenBudget.usage.outputTokens) },
        { label: t.tokenBudget.cached, value: number.format(tokenBudget.usage.cachedInputTokens) },
      ],
    },
    openConversation: (id: string) => {
      setDraft('');
      historyVm.open(id);
    },
    entries,
    canRetryQuestion: (id: string) =>
      !busy &&
      !voice.dictating &&
      !tokenBudget.reached &&
      !closed &&
      availability === 'ready' &&
      Boolean(failedQuestion(entries, id, tools)),
    retryQuestion: (id: string) => {
      if (voice.dictating) return;
      const again = failedQuestion(entries, id, tools);
      if (again) send(again.text, again.forceTools, again.readOnly);
    },
    toolPresentation: (entry: Extract<ChatEntry, { kind: 'tool' }>) => {
      const lang = language.locale.startsWith('en') ? 'en' : 'pt';
      const summary =
        entry.status === 'done'
          ? (entry.summary ?? historicalToolSummary(entry.name, entry.result))
          : undefined;
      return {
        ...toolActivity(entry.name, lang, t.tool.unknown, { copy: t.tool, args: entry.args }),
        summary: summary?.[lang],
        statusLabel: t.tool[entry.status],
        duration:
          entry.durationMs == null ? null : t.tool.duration(number.format(entry.durationMs)),
      };
    },
    resolveMedia,
    formatArgs: (args: Record<string, unknown>) => JSON.stringify(args, null, 2),
    scrollKey: `${key}:${entries.length}:${lastEntry && 'text' in lastEntry ? lastEntry.text.length : 0}`,
    draft,
    setDraft,
    voice,
    sendDictation: () => voice.releaseDictation(send),
    busy,
    typing:
      busy &&
      !streaming &&
      !(
        lastEntry?.kind === 'tool' &&
        (lastEntry.status === 'awaiting' || lastEntry.status === 'running')
      ),
    send: () => {
      send(draft);
    },
    stop,
    newConversation,
    answer,
    destructiveApproval: approved,
    revokeDestructiveApproval: () => {
      if (key) runs.approve(key, false);
    },
    suggestions:
      selected === 'gemini-nano-local' ? [] : t.suggestions.map(({ id, label }) => ({ id, label })),
    suggestion,
  };
}
