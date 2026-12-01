import type { AiTextProvider } from '../../settings/models/aiSettings';
import type { ChatProviderId } from './chatProvider';

export type AvailableChatModel = Extract<
  AiTextProvider,
  'auto' | 'gemini-nano-local' | 'google-vertex' | 'google-ai-studio'
>;

export function availableChatModels(nanoReady: boolean): readonly AvailableChatModel[] {
  return [
    'auto',
    ...(nanoReady ? ['gemini-nano-local' as const] : []),
    'google-vertex',
    'google-ai-studio',
  ];
}

/** Both the composer label and the sender use this order. Only Auto permits fallback. */
export function chatProviderOrder(
  selected: AiTextProvider,
  nanoReady: boolean,
  forceTools = false,
): readonly ChatProviderId[] {
  switch (selected) {
    case 'auto':
      return nanoReady && !forceTools
        ? ['gemini-nano-local', 'google-vertex', 'google-ai-studio']
        : ['google-vertex', 'google-ai-studio'];
    case 'gemini-nano-local':
    case 'google-vertex':
    case 'google-ai-studio':
      return [selected];
    case 'openai':
    case 'anthropic':
      return [];
  }
}

/** Format the actual provider model ID, rather than maintaining a second version. */
export function chatModelName(model: string): string {
  const version = /^gemini-(\d+(?:\.\d+)?)-flash$/.exec(model)?.[1];
  return version ? `Gemini ${version} Flash` : model;
}
