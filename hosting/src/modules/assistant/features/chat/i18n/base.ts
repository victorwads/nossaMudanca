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
  disclaimer: string;
  nanoNotice: string;
  responseSource: (provider: string, model: string) => string;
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
    titles: Record<string, string>;
    duration: (value: string) => string;
    running: (name: string) => string;
    awaiting: (name: string) => string;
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
    nanoUnavailable: string;
    nanoNeedsTools: string;
    quota: (provider: string) => string;
    credits: (provider: string) => string;
    unavailable: (provider: string) => string;
    serverSoon: (provider: string) => string;
    openAiStudioBilling: string;
    openVertex: string;
    unknown: string;
    stopped: string;
    history: string;
  };
}
