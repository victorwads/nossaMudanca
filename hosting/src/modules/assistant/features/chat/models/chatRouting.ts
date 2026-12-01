import type { AiTextProvider } from '../../settings/models/aiSettings';
import type { ChatProviderId } from './chatProvider';

export type AvailableChatModel = Extract<
  AiTextProvider,
  'auto' | 'gemini-nano-local' | 'google-ai-studio' | 'openai'
>;

export function availableChatModels(): readonly AvailableChatModel[] {
  return ['auto', 'gemini-nano-local', 'openai', 'google-ai-studio'];
}

/** Both the composer label and the sender use this order. Only Auto permits fallback. */
export function chatProviderOrder(
  selected: AiTextProvider,
  nanoReady: boolean,
  forceTools = false,
  nanoTools = false,
  hasOpenAiKey = false,
): readonly ChatProviderId[] {
  switch (selected) {
    case 'auto':
      // A provider the user has a key for comes first, then the device, then Google AI.
      return [
        ...(hasOpenAiKey ? ['openai' as const] : []),
        ...(nanoReady && (!forceTools || nanoTools) ? ['gemini-nano-local' as const] : []),
        'google-ai-studio',
      ];
    case 'gemini-nano-local':
    case 'google-ai-studio':
    case 'openai':
      return [selected];
    case 'anthropic':
      return [];
  }
}

/** Format the actual provider model ID, rather than maintaining a second version. */
export function chatModelName(model: string): string {
  const version = /^gemini-(\d+(?:\.\d+)?)-flash$/.exec(model)?.[1];
  return version ? `Gemini ${version} Flash` : model;
}
