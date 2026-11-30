import type ChatTranslation from './base';

const en: ChatTranslation = {
  title: 'Assistant',
  subtitle: 'Talk to the AI about your move.',
  beta: 'Beta',
  disclaimer: 'AI can make mistakes: double-check what matters.',
  nanoNotice: 'Use Chrome on a computer to process images and use Gemini Nano on this device.',
  responseSource: (provider, model) => `${provider} · ${model}`,
  conversationLabel: 'Conversation with the assistant',
  you: 'You',
  assistant: 'Assistant',
  typing: 'The assistant is typing',
  composerLabel: 'Message to the assistant',
  placeholder: 'Ask something about the move…',
  send: 'Send',
  stop: 'Stop',
  newConversation: 'New conversation',
  emptyTitle: 'How can I help?',
  emptyDescription:
    'Ask where something is, request a summary or ask me to create boxes and items. I ask for your confirmation before changing data.',
  suggestionsLabel: 'Suggestions',
  suggestions: [
    { id: 'hdmi', label: 'Where is the HDMI cable?', prompt: 'Which boxes have an HDMI cable?' },
    { id: 'summary', label: 'Move summary', prompt: 'Summarize the move.' },
    { id: 'fragile', label: 'Fragile boxes', prompt: 'Which boxes are fragile?' },
    {
      id: 'pending',
      label: 'What is left to process?',
      prompt: 'Which photos and audios are still pending?',
    },
  ],
  tool: {
    args: 'Arguments',
    result: 'Result',
    titles: {},
    duration: (value) => `${value} ms`,
    running: (name) => `Running ${name}…`,
    awaiting: (name) => `${name} · Waiting for your confirmation`,
    done: 'Done',
    error: 'Failed',
    rejected: 'Declined',
    confirm: 'Confirm',
    reject: 'Decline',
  },
  unavailable: {
    localTitle: 'Assistant unavailable in local mode',
    localDescription: 'Sign in and open a shared move to use the assistant.',
    disabledTitle: 'AI services are off',
    disabledDescription: 'Turn on "AI services" in the settings to talk to the assistant.',
    openSettings: 'Open settings',
  },
  errors: {
    nanoUnavailable: 'Gemini Nano is not ready on this device. Check its status in Settings > AI.',
    nanoNeedsTools:
      'This request needs tools. Select Automatic, Vertex AI, or AI Studio in settings.',
    appCheck: 'The app failed the App Check verification. Reload the page and try again.',
    quota: (provider) =>
      `Usage limit reached in ${provider}. Check the project quota or try again later.`,
    credits: (provider) =>
      `Credits depleted or billing disabled in ${provider}. Check the project billing.`,
    unavailable: (provider) =>
      `${provider} is unavailable. Check that the service is enabled for the project or try again later.`,
    serverSoon: (provider) =>
      `${provider} is not available yet. Choose Automatic, AI Studio, or Vertex AI in settings.`,
    openAiStudioBilling: 'Open AI Studio billing',
    openVertex: 'Open Vertex AI in Google Cloud',
    unknown: 'Could not reach the AI. Check your connection and try again.',
    stopped: 'Response stopped.',
    history: 'Could not load the history on this device.',
  },
};

export default en;
