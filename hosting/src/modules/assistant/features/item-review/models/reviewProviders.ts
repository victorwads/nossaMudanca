import { chatProviderOrder } from '../../chat/models/chatRouting';
import type { ChatProviderId } from '../../chat/models/chatProvider';
import type { AiTextProvider } from '../../settings/models/aiSettings';

export type ReviewBlocked =
  'cloudPermission' | 'openAiKey' | 'nanoUnavailable' | 'nanoTools' | 'noProvider';

/**
 * The review is a normal assistant conversation, so it uses the chat's providers and tool rules
 * (Nano only with tool calling) and adds the cloud permission of the review.
 */
export function reviewProviders(options: {
  selected: AiTextProvider;
  nanoReady: boolean;
  nanoTools: boolean;
  allowCloud: boolean;
  hasOpenAiKey: boolean;
}): { order: readonly ChatProviderId[]; blocked: ReviewBlocked | null } {
  const { selected, nanoReady, nanoTools, allowCloud, hasOpenAiKey } = options;
  const order = chatProviderOrder(selected, nanoReady, true, nanoTools, hasOpenAiKey).filter(
    (id) =>
      id === 'gemini-nano-local'
        ? nanoReady && nanoTools
        : allowCloud && (id !== 'openai' || hasOpenAiKey),
  );
  if (order.length) return { order, blocked: null };
  if (selected === 'gemini-nano-local')
    return { order, blocked: nanoReady ? 'nanoTools' : 'nanoUnavailable' };
  if (selected === 'openai' && !hasOpenAiKey) return { order, blocked: 'openAiKey' };
  if (selected === 'anthropic') return { order, blocked: 'noProvider' };
  return { order, blocked: allowCloud ? 'noProvider' : 'cloudPermission' };
}
