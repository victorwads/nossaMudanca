import { chatProviderOrder } from '../../chat/models/chatRouting';
import type { ChatProviderId } from '../../chat/models/chatProvider';
import type { AiTextProvider } from '../../settings/models/aiSettings';

export type ReviewBlocked =
  'openAiKey' | 'anthropicKey' | 'nanoUnavailable' | 'nanoTools' | 'noProvider';

/**
 * The review is a normal assistant conversation, so it uses the chat's providers and tool rules
 * (Nano only with tool calling). Enabling the review is the only consent it needs.
 */
export function reviewProviders(options: {
  selected: AiTextProvider;
  nanoReady: boolean;
  nanoTools: boolean;
  hasOpenAiKey: boolean;
  hasAnthropicKey: boolean;
}): { order: readonly ChatProviderId[]; blocked: ReviewBlocked | null } {
  const { selected, nanoReady, nanoTools, hasOpenAiKey, hasAnthropicKey } = options;
  const order = chatProviderOrder(
    selected,
    nanoReady,
    true,
    nanoTools,
    hasOpenAiKey,
    hasAnthropicKey,
  ).filter((id) =>
    id === 'gemini-nano-local'
      ? nanoReady && nanoTools
      : id === 'openai'
        ? hasOpenAiKey
        : id !== 'anthropic' || hasAnthropicKey,
  );
  if (order.length) return { order, blocked: null };
  if (selected === 'gemini-nano-local')
    return { order, blocked: nanoReady ? 'nanoTools' : 'nanoUnavailable' };
  if (selected === 'openai' && !hasOpenAiKey) return { order, blocked: 'openAiKey' };
  if (selected === 'anthropic' && !hasAnthropicKey) return { order, blocked: 'anthropicKey' };
  return { order, blocked: 'noProvider' };
}
