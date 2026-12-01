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
  responseSource: (provider: string, model: string) => string;
  conversationLabel: string;
  references: string;
  you: string;
  assistant: string;
  typing: string;
  voice: {
    holdHint: string;
    recording: string;
    processing: string;
    cancelled: string;
    permissionDenied: string;
    microphoneMissing: string;
    noSpeech: string;
    dictationFailed: string;
    dictationUnsupported: string;
    read: string;
    stop: string;
    auto: string;
    playbackFailed: string;
    playbackUnsupported: string;
    options: string;
    preferredVoice: string;
    rate: string;
    rateValue: (value: string) => string;
    rateSpoken: (value: string) => string;
    rateStep: (step: string) => string;
    normalRate: string;
    close: string;
    defaultVoice: string;
    voiceUnavailable: string;
    noPtVoices: string;
  };
  options: string;
  optionsTitle: string;
  nextModel: {
    title: string;
    trigger: (model: string) => string;
    nanoChoice: string;
    autoCloudHint: string;
    autoHint: string;
    nano: string;
    nanoUnavailable: string;
    cloud: (model: string) => string;

    routeFlexible: string;
    routeDevice: string;
    routeCloud: string;
    routeUnavailable: string;
    deviceHint: string;
    cloudHint: string;
    suggestionHint: string;
  };
  readOnly: string;
  composerLabel: string;
  placeholder: string;
  send: string;
  stop: string;
  newConversation: string;
  history: {
    label: string;
    search: string;
    untitled: string;
    empty: string;
    noResults: string;
    noCache: string;
    cached: string;
    syncing: string;
    loading: string;
    openError: string;
    missing: string;
    listError: string;
    writeError: string;
    retry: string;
    rename: string;
    remove: string;
    name: string;
    save: string;
    cancel: string;
    close: string;
    confirmRemove: (title: string) => string;
  };
  emptyTitle: string;
  emptyDescription: string;
  suggestionsLabel: string;
  suggestions: ChatSuggestion[];
  entities: {
    label: string;
    type: {
      box: string;
      item: string;
      truck: string;
      move: string;
      transport: string;
      apartment: string;
      room: string;
      furniture: string;
      material: string;
      model: string;
    };
  };
  media: {
    photo: string;
    audio: string;
    item: string;
    openBox: string;
    openItem: string;
    loading: string;
    unavailable: string;
    noTranscript: string;
    transcript: string;
  };
  tool: {
    args: string;
    actions: (n: number) => string;
    boxesFound: (n: number) => string;
    result: string;
    unknown: string;
    duration: (value: string) => string;
    running: string;
    awaiting: string;
    done: string;
    error: string;
    rejected: string;
    confirm: string;
    confirmAll: string;
    autoApprovalActive: string;
    stopAutoApproval: string;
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
    retry: string;
    cloudFailed: (provider: string) => string;
    nanoUnavailable: string;
    nanoNeedsTools: string;
    nanoContext: string;
    quota: (provider: string) => string;
    credits: (provider: string) => string;
    spendCap: string;
    unavailable: (provider: string) => string;
    serverSoon: (provider: string) => string;
    openAiStudioBilling: string;
    unknown: string;
    stopped: string;
    history: string;
  };
}
