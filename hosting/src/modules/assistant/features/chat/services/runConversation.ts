import { formatToolResult, type ChatEntry, type Conversation } from '../models/chatEntry';
import { addConversationTokens } from '../models/conversationTokens';
import type { ChatMessage, ChatProvider, ChatToolCall } from '../models/chatProvider';
import { runChatTurn, type ChatTool, type ChatTurnEvent } from '../models/chatTurn';
import { ASSISTANT_SYSTEM, chatRequestContext } from '../models/systemPrompt';
import { summarizeTool } from '../models/toolActivity';
import type { AiUsageService } from '../../usage/services/aiUsageService';
import { formatConversationTitle } from './conversationRecords';
import { newTurnId, type ConversationRepository } from './conversationRepository';
import { prepareChatImage } from './prepareChatImage';

let entryCounter = 0;
const newEntryId = () => {
  entryCounter += 1;
  return `e${Date.now().toString(36)}${entryCounter}`;
};

export interface ConversationRunOptions {
  conversation: Conversation;
  question: string;
  forceTools: boolean;
  readOnly: boolean;
  providers: readonly ChatProvider[];
  tools: readonly ChatTool[];
  create: boolean;
  /** Fixed title for a conversation created by the app (e.g. automatic review). */
  title?: string;
  /** Do not flag the finished reply as unread. */
  quiet?: boolean;
  locale: string;
  rejected: string;
  presentError: (
    error: unknown,
    aborted: boolean,
  ) => Pick<Extract<ChatEntry, { kind: 'error' }>, 'text' | 'actions'>;
  usage: AiUsageService;
  repository: Pick<ConversationRepository, 'writeRecords'>;
}

export function runConversation(
  options: ConversationRunOptions,
  runtime: {
    signal: AbortSignal;
    confirmations: Map<string, (accepted: boolean) => void>;
    update: (value: Conversation) => void;
    setStreaming: (value: boolean) => void;
    onReply: (id: string, text: string) => void;
    track: (writing: Promise<void>) => void;
    isAutoConfirmed: () => boolean;
  },
): Promise<boolean> {
  const {
    conversation,
    question,
    forceTools,
    readOnly,
    providers,
    tools,
    create,
    locale,
    rejected,
    presentError,
    usage,
    repository,
  } = options;
  const { signal, confirmations, update, setStreaming, onReply, track, isAutoConfirmed } = runtime;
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
  const requestContext = chatRequestContext(new Date().toLocaleDateString(locale), readOnly);
  const history: ChatMessage[] = [
    ...conversation.messages,
    { role: 'user', text: question, appContext: requestContext },
  ];
  let transcript: readonly ChatMessage[] = history;
  const turn = newTurnId();
  const offset = conversation.entries.length;
  let savedOffset = 0;
  let savedMessages = 0;
  let textEntryId: string | null = null;
  const toolEntryIds = new Map<string, string>();

  const commit = () => {
    const next: Conversation = {
      ...conversation,
      entries,
      messages: [...transcript],
      updatedAt: new Date().toISOString(),
    };
    update(next);
    return next;
  };
  const checkpoint = (create = false) => {
    const delta = entries.slice(offset + savedOffset);
    const messages = transcript.slice(conversation.messages.length + savedMessages);
    if (!create && !delta.length && !messages.length) return;
    const automaticTitle =
      savedOffset === 0 && offset === 0 ? formatConversationTitle(question) : null;
    track(
      repository.writeRecords(conversation.key, turn, delta, messages, {
        entryOffset: savedOffset,
        messageOffset: savedMessages,
        automaticTitle,
        create,
        ...(options.title && create ? { title: options.title } : {}),
      }),
    );
    savedOffset += delta.length;
    savedMessages += messages.length;
  };
  const patchTool = (call: ChatToolCall, patch: Partial<Extract<ChatEntry, { kind: 'tool' }>>) => {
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
        // The reply just finished: this starts the conversation's idle countdown.
        if (textEntryId) {
          const id = textEntryId;
          const at = new Date().toISOString();
          entries = entries.map((entry) =>
            entry.id === id && entry.kind === 'assistant' ? { ...entry, at } : entry,
          );
        }
        // A live, completed reply—not stream chunks, tool outputs, or restored history.
        if (textEntryId && !signal.aborted) onReply(textEntryId, text);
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
          result: event.status === 'rejected' ? rejected : formatToolResult(event.response),
          durationMs: event.durationMs,
          ...(summary ? { summary } : {}),
          ...(event.presentation ? { presentation: event.presentation } : {}),
        });
        break;
      }
    }
    commit();
    if (event.type === 'tool-end') checkpoint();
  };
  const confirm = (call: ChatToolCall, signal?: AbortSignal) =>
    new Promise<boolean>((resolve) => {
      const cancel = () => finish(false);
      const finish = (accepted: boolean) => {
        confirmations.delete(call.id);
        signal?.removeEventListener('abort', cancel);
        resolve(accepted);
      };
      if (signal?.aborted) finish(false);
      else {
        confirmations.set(call.id, finish);
        signal?.addEventListener('abort', cancel, { once: true });
      }
    });

  checkpoint(create);
  commit();
  return runChatTurn({
    providers,
    system: ASSISTANT_SYSTEM,
    optimizeContext: true,
    prepareImage: prepareChatImage,
    messages: history,
    tools: readOnly ? tools.filter((tool) => tool.readOnly) : tools,
    confirm,
    isAutoConfirmed,
    onEvent,
    onToolTranscript: (messages) => {
      // Queue complete pairs before asking the model again. Don't wait for online ACK.
      transcript = messages;
      checkpoint();
      commit();
    },
    signal,
    forceTools,
  })
    .then((messages) => {
      transcript = messages;
      checkpoint();
      commit();
      return true;
    })
    .catch((error: unknown) => {
      const aborted = signal.aborted;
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
          ...presentError(error, aborted),
        },
      ];
      // Keep the submitted question and any complete tool rounds, even without a final reply.
      checkpoint();
      commit();
      return false;
    });
}
