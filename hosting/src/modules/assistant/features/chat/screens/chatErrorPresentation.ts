import type ChatTranslation from '../i18n/base';
import type { ChatEntry } from '../models/chatEntry';
import type { AiTextProvider } from '../../settings/models/aiSettings';
import { ChatProviderError, ChatProvidersError, type ChatProviderId } from '../models/chatProvider';

export function presentChatError(
  error: unknown,
  aborted: boolean,
  t: ChatTranslation['errors'],
  labels: Record<ChatProviderId, string>,
  projectId: string | undefined,
  selected: AiTextProvider,
): Pick<Extract<ChatEntry, { kind: 'error' }>, 'text' | 'actions'> {
  if (aborted) return { text: t.stopped };
  if (!(error instanceof ChatProvidersError)) return { text: t.unknown };
  const last = error.failures.at(-1);
  if (!last) return { text: t.unknown };
  const { provider, error: cause } = last;
  const code = cause instanceof ChatProviderError ? cause.code : 'unknown';
  if (provider === 'gemini-nano-local') {
    if (selected !== 'gemini-nano-local') return { text: t.unknown };
    return {
      text:
        code === 'requires-tools'
          ? t.nanoNeedsTools
          : code === 'quota'
            ? t.nanoContext
            : t.nanoUnavailable,
    };
  }
  if (code === 'app-check') return { text: t.appCheck };
  if (code === 'spend-cap') return { text: t.spendCap };
  const text =
    code === 'quota'
      ? t.quota(labels[provider])
      : code === 'credits'
        ? t.credits(labels[provider])
        : code === 'unavailable'
          ? t.unavailable(labels[provider])
          : t.cloudFailed(labels[provider]);
  if (code !== 'quota' && code !== 'credits' && code !== 'unavailable') return { text };
  if (provider === 'google-ai-studio')
    return {
      text,
      actions: [{ label: t.openAiStudioBilling, url: 'https://aistudio.google.com/billing' }],
    };
  if (provider === 'google-vertex') {
    const url = new URL('https://console.cloud.google.com/vertex-ai');
    if (projectId) url.searchParams.set('project', projectId);
    return { text, actions: [{ label: t.openVertex, url: url.href }] };
  }
  return { text };
}
