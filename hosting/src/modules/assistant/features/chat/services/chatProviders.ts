import type { FirebaseApp } from 'firebase/app';
import type { ChatProvider, ChatProviderId } from '../models/chatProvider';
import { createFirebaseAiChatProvider } from './firebaseAiChatProvider';
import { createAnthropicChatProvider } from './anthropicChatProvider';
import { createOpenAiChatProvider } from './openAiChatProvider';
import type { AnthropicConfig } from '../../anthropic/services/anthropicConfig';
import type { OpenAiDeviceConfig } from '../../openai/services/openAiDeviceStorage';
import { createNanoChatProvider } from './nanoChatProvider';

/** Build clients for the ordered providers used by this chat. */
export function createChatProviders(
  app: FirebaseApp,
  order: readonly ChatProviderId[],
  byok?: { openAi?: OpenAiDeviceConfig; anthropic?: AnthropicConfig; scope: string },
): ChatProvider[] {
  return order.flatMap((id) => {
    switch (id) {
      case 'gemini-nano-local':
        return [createNanoChatProvider()];
      case 'google-ai-studio':
        return [createFirebaseAiChatProvider(app)];
      case 'openai':
        return byok?.openAi ? [createOpenAiChatProvider(byok.openAi, byok.scope)] : [];
      case 'anthropic':
        return byok?.anthropic ? [createAnthropicChatProvider(byok.anthropic)] : [];
    }
  });
}
