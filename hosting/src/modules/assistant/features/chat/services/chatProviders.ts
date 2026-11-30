import type { FirebaseApp } from 'firebase/app';
import type { AiTextProvider } from '../../settings/models/aiSettings';
import type { ChatProvider } from '../models/chatProvider';
import { createFirebaseAiChatProvider } from './firebaseAiChatProvider';
import { createNanoChatProvider } from './nanoChatProvider';

/** Ordem explícita; opções de servidor só entram quando houver integração disponível. */
export function createChatProviders(app: FirebaseApp, selected: AiTextProvider): ChatProvider[] {
  switch (selected) {
    case 'gemini-nano-local':
      return [createNanoChatProvider(app)];
    case 'auto':
      return [
        createNanoChatProvider(app),
        createFirebaseAiChatProvider(app, 'google-vertex'),
        createFirebaseAiChatProvider(app, 'google-ai-studio'),
      ];
    case 'google-vertex':
    case 'google-ai-studio':
      return [createFirebaseAiChatProvider(app, selected)];
    case 'openai':
    case 'anthropic':
      return [];
  }
}
