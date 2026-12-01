import type ChatTranslation from '../i18n/base';
import type { ChatEntry } from '../models/chatEntry';
import {
  canFallback,
  ChatProviderError,
  ChatProvidersError,
  type ChatProviderId,
} from '../models/chatProvider';

export function presentChatError(
  error: unknown,
  aborted: boolean,
  t: ChatTranslation['errors'],
  labels: Record<ChatProviderId, string>,
  projectId: string | undefined,
): Pick<Extract<ChatEntry, { kind: 'error' }>, 'text' | 'actions'> {
  if (aborted) return { text: t.stopped };
  if (!(error instanceof ChatProvidersError)) return { text: t.unknown };
  const messages: string[] = [];
  const actions: { label: string; url: string }[] = [];
  for (const { provider, error: cause } of error.failures) {
    if (provider === 'gemini-nano-local' && canFallback(cause)) {
      messages.push(
        cause.code === 'requires-tools'
          ? t.nanoNeedsTools
          : cause.code === 'quota'
            ? t.nanoContext
            : t.nanoUnavailable,
      );
    } else if (canFallback(cause)) {
      const text =
        cause.code === 'quota' ? t.quota : cause.code === 'credits' ? t.credits : t.unavailable;
      messages.push(text(labels[provider]));
      if (provider === 'google-ai-studio') {
        actions.push({ label: t.openAiStudioBilling, url: 'https://aistudio.google.com/billing' });
      } else if (provider === 'google-vertex') {
        const url = new URL('https://console.cloud.google.com/vertex-ai');
        if (projectId) url.searchParams.set('project', projectId);
        actions.push({ label: t.openVertex, url: url.href });
      }
    } else if (cause instanceof ChatProviderError && cause.code === 'app-check') {
      messages.push(t.appCheck);
    } else {
      messages.push(t.unknown);
    }
  }
  return { text: messages.join('\n') || t.unknown, actions };
}
