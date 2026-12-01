import {
  ChatProviderError,
  ChatProvidersError,
  type ChatProviderId,
} from '../../chat/models/chatProvider';

export const REVIEW_FAILURE_CODES = [
  'auth',
  'quota',
  'credits',
  'spendCap',
  'appCheck',
  'unavailable',
  'timeout',
  'nano',
  'nanoTools',
  'notReviewed',
  'stopped',
  'unknown',
] as const;
export type ReviewFailureCode = (typeof REVIEW_FAILURE_CODES)[number];

/** Why a review conversation failed, in a form that is safe to store and show. */
export interface ReviewFailure {
  code: ReviewFailureCode;
  provider?: ChatProviderId;
  /** HTTP status of the provider response, when there was one. */
  status?: number;
  /** Provider error code or status text, never free text. */
  detail?: string;
}

/** Failures that only the user can fix (key, billing, tools): retrying alone cannot help. */
const NEEDS_ACTION: ReadonlySet<ReviewFailureCode> = new Set([
  'auth',
  'credits',
  'spendCap',
  'appCheck',
  'nanoTools',
  'stopped',
]);
export const needsUserAction = (code: ReviewFailureCode) => NEEDS_ACTION.has(code);

/** Drop anything that looks like a URL or a secret, then bound the length. */
export function safeDetail(text: string): string | undefined {
  const clean = text
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/\b(?:sk|AIza|key)[-_A-Za-z0-9]{8,}\b/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
  return clean || undefined;
}

const PROVIDER_CODES: Partial<Record<ChatProviderError['code'], ReviewFailureCode>> = {
  'openai-key': 'auth',
  'anthropic-key': 'auth',
  quota: 'quota',
  'openai-flex': 'quota',
  credits: 'credits',
  'spend-cap': 'spendCap',
  'app-check': 'appCheck',
  unavailable: 'unavailable',
  'requires-tools': 'nanoTools',
};

/**
 * Classify an error from the conversation runner. Messages from providers can echo keys or user
 * text, so only the classification, the HTTP status and the provider's own error code are kept.
 */
export function classifyReviewError(error: unknown): ReviewFailure {
  if (error instanceof DOMException && error.name === 'TimeoutError') return { code: 'timeout' };
  if (error instanceof ChatProvidersError) {
    const last = error.failures.at(-1);
    if (!last) return { code: 'unknown' };
    const cause = last.error;
    const provider = last.provider;
    if (cause instanceof DOMException && cause.name === 'TimeoutError')
      return { code: 'timeout', provider };
    if (cause instanceof ChatProviderError) {
      const { status, detail } = cause.info;
      const mapped = PROVIDER_CODES[cause.code];
      const code =
        mapped ??
        (provider === 'gemini-nano-local' ? 'nano' : ('unknown' satisfies ReviewFailureCode));
      const safe = detail ? safeDetail(detail) : undefined;
      return {
        code,
        provider,
        ...(status !== undefined ? { status } : {}),
        ...(safe ? { detail: safe } : {}),
      };
    }
    return { code: provider === 'gemini-nano-local' ? 'nano' : 'unknown', provider };
  }
  return { code: 'unknown' };
}
