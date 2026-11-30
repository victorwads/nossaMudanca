import type { ToolContext } from '@nossa-mudanca/app-tools';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LOCAL_MOVE_ID, useMoves } from '@/modules/moves';
import { SETTINGS_PATH, useSession } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { useTranslation } from '@/shared/i18n';
import { useAiSettings } from '../../settings/context/aiSettingsContext';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import { createWebAppTools } from '../../webmcp/services/webAppTools';
import { createStorageMediaFiles } from '../../webmcp/services/webMediaFiles';
import {
  conversationKey,
  emptyConversation,
  summarizeToolResult,
  type ChatEntry,
  type Conversation,
} from '../models/chatEntry';
import { ChatProviderError, type ChatProvider, type ChatToolCall } from '../models/chatProvider';
import { runChatTurn, type ChatTool, type ChatTurnEvent } from '../models/chatTurn';
import { buildSystemPrompt } from '../models/systemPrompt';
import { createChatHistoryStore } from '../services/chatHistoryStore';
import { chatToolTitles, createChatTools } from '../services/chatTools';
import {
  createFirebaseAiChatProvider,
  GEMINI_CHAT_MODEL,
} from '../services/firebaseAiChatProvider';

export type AssistantAvailability = 'local' | 'disabled' | 'ready';

const historyStore = typeof indexedDB === 'undefined' ? null : createChatHistoryStore();
let entryCounter = 0;
const newEntryId = () => {
  entryCounter += 1;
  return `e${Date.now().toString(36)}${entryCounter}`;
};

interface LoadedConversation {
  key: string;
  conversation: Conversation;
  historyError: boolean;
}

/**
 * Chat do assistente: conversa por mudança guardada no aparelho, Gemini pelo Firebase AI
 * Logic, ferramentas do app executadas localmente como o usuário (confirmando alterações) e
 * consumo somado em users/{uid}/aiUsage.
 */
export function useAssistantViewModel() {
  const { scoped: t, current: language } = useTranslation(
    (translation) => translation.assistant.chat,
  );
  const session = useSession();
  const { current: move } = useMoves();
  const ai = useAiSettings();
  const user = session.status === 'signedIn' ? session.user : null;
  const uid = user?.uid ?? null;
  const moveId = move && move.id !== LOCAL_MOVE_ID ? move.id : null;
  const firebase = getFirebase();

  const availability: AssistantAvailability =
    !uid || !moveId || !firebase ? 'local' : ai.settings.enabled ? 'ready' : 'disabled';
  const key = uid && moveId ? conversationKey(uid, moveId) : null;

  const [loaded, setLoaded] = useState<LoadedConversation | null>(null);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const confirmations = useRef(new Map<string, (accepted: boolean) => void>());

  // Histórico do aparelho ao abrir a mudança.
  useEffect(() => {
    if (!key || !uid || !moveId) return;
    let active = true;
    const fresh = emptyConversation(uid, moveId, new Date().toISOString());
    const load = historyStore ? historyStore.load(key) : Promise.resolve(null);
    load
      .then((stored) => {
        if (active) setLoaded({ key, conversation: stored ?? fresh, historyError: false });
      })
      .catch(() => {
        if (active) setLoaded({ key, conversation: fresh, historyError: true });
      });
    return () => {
      active = false;
    };
  }, [key, uid, moveId]);

  // Sai da tela ou troca de mudança: interrompe a resposta em andamento.
  useEffect(
    () => () => {
      controller.current?.abort();
      for (const resolve of confirmations.current.values()) resolve(false);
      confirmations.current.clear();
    },
    [key, availability],
  );

  const conversation = loaded?.key === key ? loaded.conversation : null;

  const provider = useMemo<ChatProvider | null>(
    () =>
      firebase && availability === 'ready' ? createFirebaseAiChatProvider(firebase.app) : null,
    [firebase, availability],
  );
  const name = user?.displayName ?? null;
  const photoURL = user?.photoURL ?? null;
  const tools = useMemo<ChatTool[]>(() => {
    if (!firebase || !uid || !moveId) return [];
    const ctx: ToolContext = {
      uid,
      ...(name ? { name } : {}),
      ...(photoURL ? { photoURL } : {}),
    };
    const port = createWebAppTools({
      db: firebase.db,
      files: createStorageMediaFiles(firebase.storage),
    });
    return createChatTools(port, ctx, moveId, (tool, error) => {
      console.error('assistant', tool, error);
    });
  }, [firebase, uid, moveId, name, photoURL]);

  const update = useCallback(
    (change: (conversation: Conversation) => Conversation) => {
      setLoaded((previous) =>
        previous?.key === key
          ? { ...previous, conversation: change(previous.conversation) }
          : previous,
      );
    },
    [key],
  );

  const persist = useCallback((next: Conversation) => {
    void historyStore?.save(next).catch(() => undefined);
  }, []);

  const send = useCallback(
    (text: string) => {
      const question = text.trim();
      if (
        !question ||
        controller.current ||
        !conversation ||
        !provider ||
        !firebase ||
        !uid ||
        !move
      )
        return;
      if (availability !== 'ready') return;
      const abort = new AbortController();
      controller.current = abort;
      setDraft('');
      setBusy(true);
      setStreaming(false);

      const usage = createAiUsageService(firebase.db, uid);
      let entries: ChatEntry[] = [
        ...conversation.entries,
        { id: newEntryId(), kind: 'user', text: question },
      ];
      const history = [...conversation.messages, { role: 'user' as const, text: question }];
      let textEntryId: string | null = null;
      const toolEntryIds = new Map<string, string>();

      const commit = (messages = history) => {
        const next: Conversation = {
          ...conversation,
          entries,
          messages,
          updatedAt: new Date().toISOString(),
        };
        update(() => next);
        return next;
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
              entries = [...entries, { id: textEntryId, kind: 'assistant', text: event.delta }];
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
          case 'assistant-done':
            textEntryId = null;
            setStreaming(false);
            break;
          case 'usage':
            usage.record(
              {
                provider: provider.id,
                model: provider.model,
                kind: 'generate',
                requests: 1,
                inputTokens: event.usage.inputTokens,
                outputTokens: event.usage.outputTokens,
              },
              new Date(),
            );
            break;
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
          case 'tool-end':
            patchTool(event.call, {
              status: event.status,
              result: summarizeToolResult(event.response),
            });
            break;
        }
        commit();
      };
      const confirm = (call: ChatToolCall) =>
        new Promise<boolean>((resolve) => {
          confirmations.current.set(call.id, (accepted) => {
            confirmations.current.delete(call.id);
            resolve(accepted);
          });
        });

      commit();
      const system = buildSystemPrompt({
        moveId: move.id,
        moveName: move.name,
        userName: name,
        language: language.locale,
        today: new Date().toLocaleDateString(language.locale),
      });
      runChatTurn({
        provider,
        system,
        messages: history,
        tools,
        confirm,
        onEvent,
        signal: abort.signal,
      })
        .then((messages) => {
          persist(commit(messages));
        })
        .catch((error: unknown) => {
          const aborted =
            abort.signal.aborted ||
            (error instanceof ChatProviderError && error.code === 'aborted');
          if (!aborted) console.error('assistant', error);
          entries = entries.map((entry) =>
            entry.kind === 'tool' && (entry.status === 'running' || entry.status === 'awaiting')
              ? { ...entry, status: 'rejected', result: null }
              : entry,
          );
          entries = [
            ...entries,
            { id: newEntryId(), kind: 'error', text: errorText(error, aborted) },
          ];
          // Não coloque uma pergunta sem resposta no transcript da próxima interação.
          persist(commit(conversation.messages));
        })
        .finally(() => {
          if (controller.current === abort) controller.current = null;
          setBusy(false);
          setStreaming(false);
        });

      function errorText(error: unknown, aborted: boolean): string {
        if (aborted) return t.errors.stopped;
        if (!(error instanceof ChatProviderError)) return t.errors.unknown;
        if (error.code === 'app-check') return t.errors.appCheck;
        if (error.code === 'quota') return t.errors.quota;
        if (error.code === 'unavailable') return t.errors.unavailable;
        return t.errors.unknown;
      }
    },
    [
      conversation,
      provider,
      firebase,
      uid,
      move,
      availability,
      update,
      tools,
      persist,
      name,
      language.locale,
      t,
    ],
  );

  const stop = useCallback(() => {
    controller.current?.abort();
    for (const resolve of confirmations.current.values()) resolve(false);
  }, []);

  const newConversation = useCallback(() => {
    if (!uid || !moveId || !key || controller.current) return;
    setDraft('');
    const fresh = emptyConversation(uid, moveId, new Date().toISOString());
    setLoaded({ key, conversation: fresh, historyError: false });
    void historyStore?.remove(key).catch(() => undefined);
  }, [uid, moveId, key]);

  const answer = useCallback((callId: string, accepted: boolean) => {
    confirmations.current.get(callId)?.(accepted);
  }, []);

  const suggestion = useCallback(
    (id: string) => {
      const found = t.suggestions.find((item) => item.id === id);
      if (found) send(found.prompt);
    },
    [send, t.suggestions],
  );

  const entries = conversation?.entries ?? [];
  const lastEntry = entries.at(-1);
  return {
    t,
    availability,
    settingsPath: SETTINGS_PATH,
    model: provider?.model ?? GEMINI_CHAT_MODEL,
    loading: availability === 'ready' && !conversation,
    historyError: loaded?.key === key && loaded.historyError,
    entries,
    toolTitle: (name: string) => chatToolTitles[name] ?? name,
    formatArgs: (args: Record<string, unknown>) => JSON.stringify(args, null, 2),
    scrollKey: `${entries.length}:${lastEntry && 'text' in lastEntry ? lastEntry.text.length : 0}`,
    draft,
    setDraft,
    busy,
    typing: busy && !streaming && !(lastEntry?.kind === 'tool' && lastEntry.status === 'awaiting'),
    send: () => {
      send(draft);
    },
    stop,
    newConversation,
    answer,
    suggestions: t.suggestions.map(({ id, label }) => ({ id, label })),
    suggestion,
  };
}
