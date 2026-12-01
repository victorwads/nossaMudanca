import type {
  ResponseInputItem,
  ResponseCreateParamsNonStreaming,
  ResponseFunctionToolCall,
  ResponseOutputMessage,
  ResponseReasoningItem,
} from 'openai/resources/responses/responses';
import { toResponseInputItems } from 'openai/lib/responses/ResponseInputItems';
import { OPENAI_MODEL, type OpenAiDeviceConfig } from '../../openai/services/openAiDeviceStorage';
import {
  ChatProviderError,
  type ChatProvider,
  type ChatRequest,
  type ChatToolCall,
} from '../models/chatProvider';

const FLEX_ATTEMPT_MS = 65_000;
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
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export async function openAiCacheKey(scope: string) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(scope));
  return `nm1-${[...new Uint8Array(digest)]
    .slice(0, 24)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')}`;
}

type ReplayItem = ResponseFunctionToolCall | ResponseOutputMessage | ResponseReasoningItem;

export function openAiInput({ system, messages, inlineImages }: ChatRequest): ResponseInputItem[] {
  const input: ResponseInputItem[] = [
    {
      role: 'developer',
      content: [
        {
          type: 'input_text',
          text: system || 'Answer the user.',
          prompt_cache_breakpoint: { mode: 'explicit', ttl: '12h' },
        },
      ],
    },
  ];
  for (const message of messages) {
    if (message.role === 'user')
      input.push({
        role: 'user',
        content: message.text + (message.appContext ? `\n${message.appContext}` : ''),
      });
    else if (message.role === 'assistant') {
      if (
        message.source?.provider === 'openai' &&
        object(message.raw) &&
        Array.isArray(message.raw.output)
      ) {
        const output = message.raw.output as ReplayItem[];
        input.push(...toResponseInputItems(output));
        continue;
      }
      if (
        message.source?.provider === 'openai' &&
        object(message.raw) &&
        Array.isArray(message.raw.reasoning)
      ) {
        input.push(
          ...(message.raw.reasoning as unknown[]).filter(
            (item): item is ResponseReasoningItem =>
              object(item) &&
              item.type === 'reasoning' &&
              typeof item.encrypted_content === 'string',
          ),
        );
      }
      if (message.text) input.push({ role: 'assistant', content: message.text });
      for (const call of message.toolCalls)
        input.push({
          type: 'function_call',
          name: call.name,
          call_id: call.id,
          arguments: JSON.stringify(call.args),
        });
    } else {
      for (const item of message.results) {
        const photo = inlineImages?.get(item.id);
        const output = JSON.stringify(item.response);
        const imageUrl = photo ? `data:${photo.mimeType};base64,${photo.data}` : null;
        input.push({
          type: 'function_call_output',
          call_id: item.id,
          output: imageUrl
            ? [
                { type: 'input_text', text: output },
                {
                  type: 'input_image',
                  detail: 'low',
                  image_url: imageUrl,
                },
              ]
            : output,
        });
      }
    }
  }
  return input;
}

export function createOpenAiChatProvider(config: OpenAiDeviceConfig, scope: string): ChatProvider {
  return {
    id: 'openai',
    model: OPENAI_MODEL,
    modelTimeoutMs: config.tier === 'flex' ? 140_000 : 65_000,
    async *send(request) {
      if (!config.apiKey) throw new ChatProviderError('openai-key', 'OpenAI key missing');
      const { default: OpenAI } = await import('openai');
      // Explicit BYOK: only the key entered on this device, never a bundled/server secret.
      const client = new OpenAI({
        apiKey: config.apiKey,
        dangerouslyAllowBrowser: true,
        baseURL: 'https://api.openai.com/v1',
        maxRetries: 0,
        logLevel: 'off',
        fetchOptions: { redirect: 'error', cache: 'no-store' },
      });
      const params: ResponseCreateParamsNonStreaming = {
        model: OPENAI_MODEL,
        service_tier: config.tier,
        store: false,
        max_output_tokens: 2048,
        input: openAiInput(request),
        include: ['reasoning.encrypted_content'],
        prompt_cache_key: await openAiCacheKey(scope),
        prompt_cache_options: { mode: 'explicit', ttl: '12h' },
        tools: request.tools.map(({ name, description, parameters }) => ({
          type: 'function',
          name,
          description,
          parameters,
          strict: false,
        })),
        tool_choice: request.tools.length ? (request.forceTools ? 'required' : 'auto') : 'none',
      };
      for (let attempt = 0; attempt < 2; attempt++) {
        request.signal?.throwIfAborted();
        try {
          const response = await client.responses.create(params, {
            timeout: config.tier === 'flex' ? FLEX_ATTEMPT_MS : 60_000,
            ...(request.signal ? { signal: request.signal } : {}),
          });
          if (response.usage)
            yield {
              type: 'usage',
              usage: {
                inputTokens: response.usage.input_tokens,
                cachedInputTokens: response.usage.input_tokens_details.cached_tokens,
                outputTokens: response.usage.output_tokens,
              },
            };
          if (response.status !== 'completed')
            throw new ChatProviderError('unavailable', 'OpenAI response incomplete');
          const toolCalls: ChatToolCall[] = [];
          const replay: ReplayItem[] = [];
          for (const item of response.output) {
            if (
              item.type === 'message' ||
              item.type === 'function_call' ||
              (item.type === 'reasoning' && item.encrypted_content)
            )
              replay.push(item);
            if (item.type !== 'function_call') continue;
            const args: unknown = JSON.parse(item.arguments);
            if (!object(args) || !request.tools.some(({ name }) => name === item.name))
              throw new ChatProviderError('unavailable', 'Invalid OpenAI tool call');
            toolCalls.push({ id: item.call_id, name: item.name, args });
          }
          yield {
            type: 'message',
            message: {
              role: 'assistant',
              text: response.output_text,
              toolCalls,
              ...(toolCalls.length ? { raw: { output: replay } } : {}),
            },
          };
          return;
        } catch (error) {
          request.signal?.throwIfAborted();
          const status: unknown = error instanceof OpenAI.APIError ? error.status : undefined;
          const timedOut = error instanceof OpenAI.APIConnectionTimeoutError;
          const code: unknown = error instanceof OpenAI.APIError ? error.code : undefined;
          const info = {
            ...(typeof status === 'number' ? { status } : {}),
            ...(typeof code === 'string' && /^[\w.-]{1,60}$/.test(code)
              ? { detail: code }
              : timedOut
                ? { detail: 'timeout' }
                : {}),
          };
          const billing = code === 'insufficient_quota' || code === 'billing_hard_limit_reached';
          if (attempt === 0 && config.tier === 'flex' && !billing && (status === 429 || timedOut)) {
            await delay(500, request.signal);
            continue;
          }
          // API/SDK error bodies can contain secrets and prompts. Do not forward or log them.
          throw new ChatProviderError(
            status === 401 || status === 403
              ? 'openai-key'
              : billing
                ? 'credits'
                : config.tier === 'flex' && (timedOut || status === 429)
                  ? 'openai-flex'
                  : status === 429
                    ? 'quota'
                    : 'unavailable',
            'OpenAI request failed',
            info,
          );
        }
      }
    },
  };
}
