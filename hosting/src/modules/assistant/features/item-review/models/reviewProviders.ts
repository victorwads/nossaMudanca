import { chatProviderOrder } from '../../chat/models/chatRouting';
import type { ChatProviderId } from '../../chat/models/chatProvider';
import type { AiTextProvider } from '../../settings/models/aiSettings';

export type ReviewBlocked = 'openAiKey' | 'nanoUnavailable' | 'nanoTools' | 'noProvider';

/**
 * The review is a normal assistant conversation, so it uses the chat's providers and tool rules
 * (Nano only with tool calling). Enabling the review is the only consent it needs.
 */
export function reviewProviders(options: {
  selected: AiTextProvider;
  nanoReady: boolean;
  nanoTools: boolean;
  hasOpenAiKey: boolean;
}): { order: readonly ChatProviderId[]; blocked: ReviewBlocked | null } {
  const { selected, nanoReady, nanoTools, hasOpenAiKey } = options;
  const order = chatProviderOrder(selected, nanoReady, true, nanoTools, hasOpenAiKey).filter(
    (id) => (id === 'gemini-nano-local' ? nanoReady && nanoTools : id !== 'openai' || hasOpenAiKey),
  );
  if (order.length) return { order, blocked: null };
  if (selected === 'gemini-nano-local')
    return { order, blocked: nanoReady ? 'nanoTools' : 'nanoUnavailable' };
  if (selected === 'openai' && !hasOpenAiKey) return { order, blocked: 'openAiKey' };
  if (selected === 'anthropic') return { order, blocked: 'noProvider' };
  return { order, blocked: 'noProvider' };
}
