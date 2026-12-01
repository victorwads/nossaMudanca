import type { FirebaseApp } from 'firebase/app';
import type { ChatProvider, ChatProviderId } from '../models/chatProvider';
import { createFirebaseAiChatProvider } from './firebaseAiChatProvider';
import { createNanoChatProvider } from './nanoChatProvider';

/** Build clients for the ordered providers used by this chat. */
export function createChatProviders(
  app: FirebaseApp,
  order: readonly ChatProviderId[],
): ChatProvider[] {
  return order.flatMap((id) => {
    switch (id) {
      case 'gemini-nano-local':
        return [createNanoChatProvider()];
      case 'google-vertex':
      case 'google-ai-studio':
        return [createFirebaseAiChatProvider(app, id)];
      case 'openai':
      case 'anthropic':
        return [];
    }
  });
}
