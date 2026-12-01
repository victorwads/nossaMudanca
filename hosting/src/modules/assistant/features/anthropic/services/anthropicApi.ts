const API = 'https://api.anthropic.com/v1';
/** Latest documented API version; it only differs from 2023-06-01 in options this app does not send. */
export const ANTHROPIC_VERSION = '2026-10-21';

export type AnthropicFailure =
  | 'auth'
  | 'cors'
  | 'billing'
  | 'rate'
  | 'overloaded'
  | 'timeout'
  | 'network'
  | 'thinking'
  | 'other';

/**
 * A failed request reduced to safe facts: the HTTP status, Anthropic's error type and a
 * classification. The message body is read for the classification only and never kept, because
 * it can quote the prompt.
 */
export class AnthropicError extends Error {
  override name = 'AnthropicError';
  constructor(
    readonly failure: AnthropicFailure,
    readonly status: number,
    readonly type?: string,
  ) {
    super(`Anthropic request failed (${status || failure}${type ? ` ${type}` : ''})`);
  }
}

function classify(status: number, type: string | undefined, message: string): AnthropicFailure {
  if (/^CORS requests are not allowed/i.test(message)) return 'cors';
  if (/bound to a different conversation/i.test(message)) return 'thinking';
  if (/credit balance|spend limit|usage limit|billing/i.test(message)) return 'billing';
  if (status === 401 || status === 403) return 'auth';
  if (status === 429) return 'rate';
  if (status === 529 || type === 'overloaded_error') return 'overloaded';
  return 'other';
}

/**
 * Direct browser call with the official opt-in header. Organizations with zero data retention or
 * customer-managed keys reject it with a 401 'CORS requests are not allowed' (reported as 'cors').
 */
export async function anthropicRequest(
  apiKey: string,
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; signal?: AbortSignal; timeoutMs: number },
): Promise<unknown> {
  const { method = 'POST', body, signal, timeoutMs } = options;
  const timeout = AbortSignal.timeout(timeoutMs);
  let response: Response;
  try {
    response = await fetch(API + path, {
      method,
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': ANTHROPIC_VERSION,
        'anthropic-dangerous-direct-browser-access': 'true',
        ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      redirect: 'error',
      cache: 'no-store',
    });
  } catch {
    signal?.throwIfAborted();
    throw new AnthropicError(timeout.aborted ? 'timeout' : 'network', 0, undefined);
  }
  if (!response.ok) {
    let type: string | undefined;
    let message = '';
    try {
      const data = (await response.json()) as { error?: { type?: unknown; message?: unknown } };
      if (typeof data.error?.type === 'string' && /^[\w.-]{1,60}$/.test(data.error.type))
        type = data.error.type;
      if (typeof data.error?.message === 'string') message = data.error.message;
    } catch {
      /* A non-JSON body only loses the classification. */
    }
    throw new AnthropicError(classify(response.status, type, message), response.status, type);
  }
  return response.json();
}

export interface AnthropicUsage {
  input_tokens?: number;
  output_tokens?: number;
  cache_read_input_tokens?: number;
  cache_creation_input_tokens?: number;
}

/** Anthropic reports uncached input apart from the cache; sum them like the other providers. */
export function normalizeAnthropicUsage(usage: AnthropicUsage | undefined) {
  if (!usage) return null;
  const read = usage.cache_read_input_tokens ?? 0;
  return {
    inputTokens: (usage.input_tokens ?? 0) + read + (usage.cache_creation_input_tokens ?? 0),
    cachedInputTokens: read,
    outputTokens: usage.output_tokens ?? 0,
  };
}
