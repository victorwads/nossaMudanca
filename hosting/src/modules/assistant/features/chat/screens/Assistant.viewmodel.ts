import type { ToolContext } from '@nossa-mudanca/app-tools';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { settingsPaths, useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { useTranslation } from '@/shared/i18n';
import { useNanoStatus } from '../../nano/hooks/useNanoStatus';
import { nanoToolCallingEnabled } from '../../nano/services/nanoTools';
import { nanoNoticeKind } from '../../nano/services/nanoModel';
import { useOpenAiDevice } from '../../openai/hooks/useOpenAiDevice';
import { OPENAI_MODEL } from '../../openai/services/openAiDeviceStorage';
import { useAiSettings } from '../../settings/context/aiSettingsContext';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import { createWebAppTools } from '../../webmcp/services/webAppTools';
import { createStorageMediaFiles } from '../../webmcp/services/webMediaFiles';
import { formatToolResult, type ChatEntry, type Conversation } from '../models/chatEntry';
import { addConversationTokens, conversationTokenBudget } from '../models/conversationTokens';
import { failedQuestion } from '../models/chatRetry';
import { mediaOrigin, type ChatMediaRef } from '../models/chatMedia';
import type { ChatProviderId, ChatSource, ChatToolCall } from '../models/chatProvider';
import { runChatTurn, type ChatTool, type ChatTurnEvent } from '../models/chatTurn';
import { availableChatModels, chatModelName, chatProviderOrder } from '../models/chatRouting';
import { historicalToolSummary, summarizeTool, toolActivity } from '../models/toolActivity';
import { ASSISTANT_SYSTEM, chatRequestContext } from '../models/systemPrompt';
import { prepareChatImage } from '../services/prepareChatImage';
import { formatConversationTitle } from '../services/conversationRecords';
import { newTurnId } from '../services/conversationRepository';
import { useConversationHistory } from './conversationHistory.viewmodel';
import { useDestructiveApproval } from './useDestructiveApproval';
import { createChatProviders } from '../services/chatProviders';
import { GEMINI_CHAT_MODEL } from '../services/firebaseAiChatProvider';
import { createChatTools } from '../services/chatTools';
import { useChatVoice } from '../voice/useChatVoice';
import { presentChatError } from './chatErrorPresentation';

export type AssistantAvailability = 'local' | 'disabled' | 'server-soon' | 'ready';

let entryCounter = 0;
const newEntryId = () => {
  entryCounter += 1;
  return `e${Date.now().toString(36)}${entryCounter}`;
};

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
  const nanoReady = nanoText?.state === 'available';
  const nanoTools = nanoToolCallingEnabled();
  const modelChoices = availableChatModels();
  const server = selected === 'anthropic' ? selected : null;
  const availability: AssistantAvailability =
    !uid || !moveId || !firebase
      ? 'local'
      : !ai.settings.enabled
        ? 'disabled'
        : server
          ? 'server-soon'
          : 'ready';
  const historyVm = useConversationHistory(firebase?.db, uid, moveId);
  const { key, routeId, conversation, repository, track, openSaved, update, create } = historyVm;
  const { approved, isApproved, setApproved } = useDestructiveApproval(key);

  const voice = useChatVoice(language.locale, key, t.voice);
  const { sendStarted, speakNewReply, stopReading } = voice;
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const confirmations = useRef(new Map<string, (accepted: boolean) => void>());

  // Sai da tela ou troca de mudança: interrompe a resposta em andamento.
  useEffect(
    () => () => {
      controller.current?.abort();
      for (const resolve of confirmations.current.values()) resolve(false);
      confirmations.current.clear();
    },
    [key, availability, selected, openAi.apiKey, openAi.tier],
  );

  const providers = useMemo(
    () =>
      firebase && availability === 'ready'
        ? createChatProviders(
            firebase.app,
            chatProviderOrder(selected, nanoReady, false, false, Boolean(openAi.apiKey)),
            { config: openAi, scope: JSON.stringify([uid, moveId, conversation?.key ?? key]) },
          )
        : [],
    [firebase, availability, selected, nanoReady, openAi, uid, moveId, conversation?.key, key],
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
        controller.current ||
        !conversation ||
        conversationTokenBudget(conversation.entries).reached ||
        !key ||
        !repository ||
        !providers.length ||
        !firebase ||
        !uid ||
        !move
      )
        return;
      if (availability !== 'ready') return;
      sendStarted();
      const abort = new AbortController();
      controller.current = abort;
      setDraft('');
      setBusy(true);
      setStreaming(false);

      const usage = createAiUsageService(firebase.db, uid);
      let entries: ChatEntry[] = [
        ...conversation.entries,
        {
          id: newEntryId(),
          kind: 'user',
          text: question,
          ...(forceTools ? { forceTools } : {}),
          ...(readOnly ? { readOnly } : {}),
        },
      ];
      const history = [...conversation.messages, { role: 'user' as const, text: question }];
      const turn = newTurnId();
      const offset = conversation.entries.length;
      let savedOffset = 0;
      let textEntryId: string | null = null;
      const toolEntryIds = new Map<string, string>();

      const commit = (messages = history) => {
        const next: Conversation = {
          ...conversation,
          entries,
          messages,
          updatedAt: new Date().toISOString(),
        };
        update(key, next);
        return next;
      };
      const checkpoint = (messages: Conversation['messages'] = [], create = false) => {
        const delta = entries.slice(offset + savedOffset);
        const automaticTitle =
          savedOffset === 0 && offset === 0 ? formatConversationTitle(question) : null;
        track(
          repository.writeRecords(conversation.key, turn, delta, messages, {
            entryOffset: savedOffset,
            automaticTitle,
            create,
          }),
        );
        savedOffset += delta.length;
      };
      const patchTool = (
        call: ChatToolCall,
        patch: Partial<Extract<ChatEntry, { kind: 'tool' }>>,
      ) => {
        const id = toolEntryIds.get(call.id);
        entries = entries.map((entry) =>
          entry.id === id && entry.kind === 'tool' ? { ...entry, ...patch } : entry,
        );
      };
      const onEvent = (event: ChatTurnEvent) => {
        switch (event.type) {
          case 'text': {
            setStreaming(true);
            if (!textEntryId) {
              textEntryId = newEntryId();
              entries = [
                ...entries,
                { id: textEntryId, kind: 'assistant', text: event.delta, source: event.source },
              ];
            } else {
              const id = textEntryId;
              entries = entries.map((entry) =>
                entry.id === id && entry.kind === 'assistant'
                  ? { ...entry, text: entry.text + event.delta }
                  : entry,
              );
            }
            break;
          }
          case 'assistant-retry':
            entries = entries.filter((entry) => entry.id !== textEntryId);
            textEntryId = null;
            setStreaming(false);
            break;
          case 'assistant-done': {
            const { text, source } = event.message;
            if (text && !textEntryId) {
              textEntryId = newEntryId();
              entries = [
                ...entries,
                { id: textEntryId, kind: 'assistant', text, ...(source ? { source } : {}) },
              ];
            }
            // A live, completed reply—not stream chunks, tool outputs, or restored history.
            if (textEntryId && !abort.signal.aborted) speakNewReply(textEntryId, text);
            textEntryId = null;
            setStreaming(false);
            break;
          }
          case 'usage': {
            const userEntry = entries[offset];
            if (userEntry?.kind === 'user') {
              const updated = {
                ...userEntry,
                tokenUsage: addConversationTokens(userEntry.tokenUsage, event.usage),
              };
              entries = entries.map((entry) => (entry.id === userEntry.id ? updated : entry));
              // Rewrite the same private question fragment; no additional read or provider input.
              track(repository.writeRecords(conversation.key, turn, [updated], []));
            }
            usage.record(
              {
                provider: event.source.provider,
                model: event.source.model,
                kind: 'generate',
                requests: 1,
                inputTokens: event.usage.inputTokens,
                outputTokens: event.usage.outputTokens,
                ...(event.usage.cachedInputTokens !== undefined
                  ? { cachedInputTokens: event.usage.cachedInputTokens }
                  : {}),
                ...(event.usage.estimated ? { estimated: true } : {}),
              },
              new Date(),
            );
            break;
          }
          case 'tool-start': {
            const id = newEntryId();
            toolEntryIds.set(event.call.id, id);
            entries = [
              ...entries,
              {
                id,
                kind: 'tool',
                callId: event.call.id,
                name: event.call.name,
                args: event.call.args,
                status: event.awaiting ? 'awaiting' : 'running',
                result: null,
              },
            ];
            break;
          }
          case 'tool-running':
            patchTool(event.call, { status: 'running' });
            break;
          case 'tool-end': {
            const summary =
              event.status === 'done' ? summarizeTool(event.call.name, event.response) : undefined;
            patchTool(event.call, {
              status: event.status,
              result:
                event.status === 'rejected' ? t.tool.rejected : formatToolResult(event.response),
              durationMs: event.durationMs,
              ...(summary ? { summary } : {}),
              ...(event.presentation ? { presentation: event.presentation } : {}),
            });
            break;
          }
        }
        commit();
        if (event.type === 'assistant-done' || event.type === 'tool-end') checkpoint();
      };
      const confirm = (call: ChatToolCall, signal?: AbortSignal) =>
        new Promise<boolean>((resolve) => {
          const cancel = () => finish(false);
          const finish = (accepted: boolean) => {
            confirmations.current.delete(call.id);
            signal?.removeEventListener('abort', cancel);
            resolve(accepted);
          };
          if (signal?.aborted) finish(false);
          else {
            confirmations.current.set(call.id, finish);
            signal?.addEventListener('abort', cancel, { once: true });
          }
        });

      checkpoint([], !routeId);
      const next = commit();
      if (!routeId) openSaved(key, next);
      const requestContext = chatRequestContext(
        new Date().toLocaleDateString(language.locale),
        readOnly,
      );
      runChatTurn({
        providers: forceTools
          ? providers.filter((provider) =>
              chatProviderOrder(selected, nanoReady, true, nanoTools, hasOpenAiKey).includes(
                provider.id,
              ),
            )
          : providers,
        system: ASSISTANT_SYSTEM,
        requestContext,
        optimizeContext: true,
        prepareImage: prepareChatImage,
        messages: history,
        tools: readOnly ? tools.filter((tool) => tool.readOnly) : tools,
        confirm,
        isAutoConfirmed: isApproved,
        onEvent,
        signal: abort.signal,
        forceTools,
      })
        .then((messages) => {
          commit(messages);
          checkpoint(messages.slice(conversation.messages.length));
        })
        .catch((error: unknown) => {
          const aborted = abort.signal.aborted;
          if (!aborted) console.error('assistant', error);
          entries = entries.map((entry) =>
            entry.kind === 'tool' && (entry.status === 'running' || entry.status === 'awaiting')
              ? { ...entry, status: 'rejected', result: null }
              : entry,
          );
          entries = [
            ...entries,
            {
              id: newEntryId(),
              kind: 'error',
              ...presentChatError(error, aborted, t.errors, providerLabels, selected),
            },
          ];
          // Não coloque uma pergunta sem resposta no transcript da próxima interação.
          commit(conversation.messages);
          checkpoint();
        })
        .finally(() => {
          if (controller.current === abort) controller.current = null;
          setBusy(false);
          setStreaming(false);
        });
    },
    [
      conversation,
      setDraft,
      providers,
      selected,
      nanoReady,
      nanoTools,
      hasOpenAiKey,
      providerLabels,
      firebase,
      uid,
      move,
      availability,
      update,
      tools,
      key,
      routeId,
      repository,
      track,
      openSaved,
      language.locale,
      t,
      sendStarted,
      speakNewReply,
      isApproved,
    ],
  );

  const stop = useCallback(() => {
    controller.current?.abort();
    stopReading();
    for (const resolve of confirmations.current.values()) resolve(false);
  }, [stopReading]);

  const newConversation = useCallback(() => {
    if (!repository || controller.current) return;
    setDraft('');
    create();
  }, [repository, create, setDraft]);

  const answer = useCallback(
    (callId: string, decision: 'accept' | 'decline' | 'approve-conversation') => {
      const resolve = confirmations.current.get(callId);
      if (!resolve) return;
      if (decision === 'approve-conversation') setApproved(true);
      resolve(decision !== 'decline');
    },
    [setApproved],
  );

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
  const compactTokens = new Intl.NumberFormat(language.locale, {
    notation: 'compact',
    maximumFractionDigits: 1,
  });
  const number = new Intl.NumberFormat(language.locale);
  const modelText = t.nextModel;
  const cloudModel = chatModelName(GEMINI_CHAT_MODEL);
  const cloudSummary = modelText.cloud(cloudModel);
  const nextProvider = providers[0]?.id;
  const nextModel = server
    ? providerLabels[server]
    : nextProvider === 'gemini-nano-local'
      ? nanoReady
        ? modelText.nano
        : modelText.nanoUnavailable
      : nextProvider === 'openai'
        ? hasOpenAiKey
          ? OPENAI_MODEL
          : t.errors.openAiKey
        : cloudSummary;
  const modelLabels = {
    auto: providerText.providerAuto,
    openai: providerText.providerOpenAi,
    'gemini-nano-local': modelText.nanoChoice,
    'google-ai-studio': providerText.providerAiStudio,
  };
  // Report the possible inference destinations, not just the first candidate in Auto.
  const hasNano = nextProvider === 'gemini-nano-local';
  const canUseCloud = providers.some(
    ({ id }) => id === 'google-ai-studio' || (id === 'openai' && hasOpenAiKey),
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
      : selected === 'auto' && canUseCloud
        ? nanoReady
          ? modelText.autoHint
          : hasOpenAiKey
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
        if (next && next !== selected && !controller.current && !voice.dictating) {
          ai.update({ textProvider: next });
        }
      },
    },
    settingsPath: settingsPaths.ai,
    serverSoon: server ? t.errors.serverSoon(providerLabels[server]) : null,
    responseSource: ({ provider, model }: ChatSource) =>
      t.responseSource(
        historicalSourceLabels.get(provider) ?? providerText.providerLegacyCloud,
        model,
      ),
    loading: historyVm.loading,
    history: historyVm,
    locale: language.locale,
    canSend: availability === 'ready' && conversation !== null && !tokenBudget.reached,
    tokenBudget: {
      ...tokenBudget,
      visible: conversation !== null,
      text: t.tokenBudget.amount(
        compactTokens.format(tokenBudget.total),
        compactTokens.format(tokenBudget.limit),
      ),
    },
    openConversation: (id: string) => {
      if (controller.current) return;
      setDraft('');
      historyVm.open(id);
    },
    entries,
    canRetryQuestion: (id: string) =>
      !busy &&
      !voice.dictating &&
      !tokenBudget.reached &&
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
        ...toolActivity(entry.name, lang, t.tool.unknown),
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
    revokeDestructiveApproval: () => setApproved(false),
    suggestions:
      selected === 'gemini-nano-local' ? [] : t.suggestions.map(({ id, label }) => ({ id, label })),
    suggestion,
  };
}
