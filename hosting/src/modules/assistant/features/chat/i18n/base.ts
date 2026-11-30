import type { Translation } from '@wads.dev/i18n-ts';

export interface ChatSuggestion extends Translation {
  id: string;
  label: string;
  prompt: string;
}

export default interface ChatTranslation extends Translation {
  title: string;
  subtitle: string;
  beta: string;
  poweredBy: (model: string) => string;
  conversationLabel: string;
  you: string;
  assistant: string;
  typing: string;
  composerLabel: string;
  placeholder: string;
  send: string;
  stop: string;
  newConversation: string;
  emptyTitle: string;
  emptyDescription: string;
  suggestionsLabel: string;
  suggestions: ChatSuggestion[];
  tool: {
    args: string;
    result: string;
    running: string;
    awaiting: string;
    done: string;
    error: string;
    rejected: string;
    confirm: string;
    reject: string;
  };
  unavailable: {
    localTitle: string;
    localDescription: string;
    disabledTitle: string;
    disabledDescription: string;
    openSettings: string;
  };
  errors: {
    appCheck: string;
    quota: string;
    unavailable: string;
    unknown: string;
    stopped: string;
    history: string;
  };
}
