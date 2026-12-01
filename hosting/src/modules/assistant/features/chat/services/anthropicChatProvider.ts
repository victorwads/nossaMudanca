import {
  AnthropicError,
  anthropicRequest,
  normalizeAnthropicUsage,
  type AnthropicUsage,
} from '../../anthropic/services/anthropicApi';
import { anthropicModelOf, type AnthropicConfig } from '../../anthropic/services/anthropicConfig';
import {
  ChatProviderError,
  type ChatProvider,
  type ChatRequest,
  type ChatToolCall,
} from '../models/chatProvider';

type Block = Record<string, unknown>;
interface AnthropicMessage {
  role: 'user' | 'assistant';
  content: string | Block[];
}

const MAX_TOKENS = 4096;
const REQUEST_TIMEOUT_MS = 85_000;
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const delay = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    signal?.throwIfAborted();
    const stop = () => {
      clearTimeout(timer);
      reject(new DOMException('Stopped', 'AbortError'));
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', stop);
      resolve();
    }, ms);
    signal?.addEventListener('abort', stop, { once: true });
  });
/** Tool call IDs from other providers can hold characters the API does not accept. */
const safeId = (id: string) => id.replace(/[^\w-]/g, '_').slice(0, 64);
const isThinking = (block: unknown) =>
  object(block) && (block.type === 'thinking' || block.type === 'redacted_thinking');

/**
 * Conversation in the Messages API shape. An assistant turn this provider produced with tool calls
 * is replayed exactly as returned (thinking blocks included), as the API requires; turns from other
 * providers are rebuilt from text and tool calls.
 */
export function anthropicMessages(
  { messages, inlineImages }: Pick<ChatRequest, 'messages' | 'inlineImages'>,
  keepThinking = true,
): AnthropicMessage[] {
  const result: AnthropicMessage[] = [];
  for (const message of messages) {
    if (message.role === 'user') {
      result.push({
        role: 'user',
        content: message.text + (message.appContext ? `\n${message.appContext}` : ''),
      });
    } else if (message.role === 'assistant') {
      if (
        message.source?.provider === 'anthropic' &&
        object(message.raw) &&
        Array.isArray(message.raw.content)
      ) {
        const content = (message.raw.content as unknown[]).filter(
          (block): block is Block => object(block) && (keepThinking || !isThinking(block)),
        );
        if (content.length) result.push({ role: 'assistant', content });
        continue;
      }
      const content: Block[] = [
        ...(message.text.trim() ? [{ type: 'text', text: message.text }] : []),
        ...message.toolCalls.map((call) => ({
          type: 'tool_use',
          id: safeId(call.id),
          name: call.name,
          input: call.args,
        })),
      ];
      if (content.length) result.push({ role: 'assistant', content });
    } else {
      result.push({
        role: 'user',
        content: message.results.map((item) => {
          const photo = inlineImages?.get(item.id);
          const output = JSON.stringify(item.response);
          return {
            type: 'tool_result',
            tool_use_id: safeId(item.id),
            content: photo
              ? [
                  { type: 'text', text: output },
                  {
                    type: 'image',
                    source: { type: 'base64', media_type: photo.mimeType, data: photo.data },
                  },
                ]
              : output,
          };
        }),
      });
    }
  }
  return result;
}

function toolNamesInUse(messages: readonly AnthropicMessage[]) {
  const names = new Set<string>();
  for (const { content } of messages)
    if (Array.isArray(content))
      for (const block of content)
        if (block.type === 'tool_use' && typeof block.name === 'string') names.add(block.name);
  return [...names];
}

function toProviderError(error: unknown): never {
  if (!(error instanceof AnthropicError)) throw error;
  const info = {
    ...(error.status ? { status: error.status } : {}),
    ...(error.failure === 'cors' || error.failure === 'timeout' || error.failure === 'network'
      ? { detail: error.failure }
      : error.type
        ? { detail: error.type }
        : {}),
  };
  const code =
    error.failure === 'auth'
      ? 'anthropic-key'
      : error.failure === 'billing'
        ? 'credits'
        : error.failure === 'rate'
          ? 'quota'
          : 'unavailable';
  // API/SDK error bodies can contain secrets and prompts. Do not forward or log them.
  throw new ChatProviderError(code, 'Anthropic request failed', info);
}

export function createAnthropicChatProvider(config: AnthropicConfig): ChatProvider {
  const model = anthropicModelOf(config);
  return {
    id: 'anthropic',
    model,
    modelTimeoutMs: 90_000,
    async *send(request) {
      if (!config.apiKey) throw new ChatProviderError('anthropic-key', 'Anthropic key missing');
      let keepThinking = true;
      let transientRetry = false;
      for (;;) {
        request.signal?.throwIfAborted();
        const messages = anthropicMessages(request, keepThinking);
        const names = request.tools.length ? [] : toolNamesInUse(messages);
        const tools = request.tools.length
          ? request.tools.map(({ name, description, parameters }) => ({
              name,
              description,
              input_schema: parameters,
            }))
          : // The API wants every tool named in the history to be declared, even to forbid more calls.
            names.map((name) => ({ name, description: name, input_schema: { type: 'object' } }));
        try {
          const response = (await anthropicRequest(config.apiKey, '/messages', {
            body: {
              model,
              max_tokens: MAX_TOKENS,
              // Automatic prompt caching: the breakpoint follows the end of the growing conversation.
              cache_control: { type: 'ephemeral' },
              system: request.system || 'Answer the user.',
              messages,
              ...(tools.length
                ? {
                    tools,
                    tool_choice: request.tools.length
                      ? request.forceTools
                        ? { type: 'any' }
                        : { type: 'auto' }
                      : { type: 'none' },
                  }
                : {}),
            },
            timeoutMs: REQUEST_TIMEOUT_MS,
            ...(request.signal ? { signal: request.signal } : {}),
          })) as {
            content?: unknown;
            stop_reason?: unknown;
            usage?: AnthropicUsage;
          };
          const usage = normalizeAnthropicUsage(response.usage);
          if (usage) yield { type: 'usage', usage };
          if (response.stop_reason === 'refusal')
            throw new ChatProviderError('unavailable', 'Anthropic declined the request', {
              detail: 'refusal',
            });
          const content = Array.isArray(response.content) ? (response.content as unknown[]) : [];
          let text = '';
          const toolCalls: ChatToolCall[] = [];
          for (const block of content) {
            if (!object(block)) continue;
            if (block.type === 'text' && typeof block.text === 'string') text += block.text;
            if (block.type !== 'tool_use') continue;
            if (
              typeof block.id !== 'string' ||
              typeof block.name !== 'string' ||
              !object(block.input) ||
              !request.tools.some(({ name }) => name === block.name)
            )
              throw new ChatProviderError('unavailable', 'Invalid Anthropic tool call');
            toolCalls.push({ id: block.id, name: block.name, args: block.input });
          }
          if (response.stop_reason === 'max_tokens' && !text.trim() && !toolCalls.length)
            throw new ChatProviderError('unavailable', 'Anthropic response incomplete');
          yield {
            type: 'message',
            message: {
              role: 'assistant',
              text,
              toolCalls,
              ...(toolCalls.length ? { raw: { content } } : {}),
            },
          };
          return;
        } catch (error) {
          request.signal?.throwIfAborted();
          if (error instanceof AnthropicError) {
            // Thinking from an earlier turn no longer matches the system prompt or tools: send it again without it.
            if (error.failure === 'thinking' && keepThinking) {
              keepThinking = false;
              continue;
            }
            if (
              !transientRetry &&
              (error.failure === 'overloaded' ||
                error.failure === 'network' ||
                error.failure === 'timeout')
            ) {
              transientRetry = true;
              await delay(500, request.signal);
              continue;
            }
          }
          toProviderError(error);
        }
      }
    },
  };
}
