import type AiSettingsTranslation from './base';

const en: AiSettingsTranslation = {
  unavailable: 'Sign in to use the AI features.',
  enabledLabel: 'AI services',
  enabledDescription: 'Turns on the app artificial intelligence features for your account.',
  embeddingsLabel: 'Smart search on this device',
  embeddingsDescription: (megabytes) =>
    `Finds boxes by meaning (e.g. "kitchen stuff"), even offline. Uses an open model (EmbeddingGemma, ~${megabytes} MB) downloaded once on this device.`,
  confirmDownload: (megabytes) =>
    `Download the smart search model (~${megabytes} MB) on this device? It is downloaded only once; Wi-Fi is recommended.`,
  downloadNeeded: (megabytes) =>
    `Smart search is on for your account, but the model (~${megabytes} MB) has not been downloaded on this device yet.`,
  downloadModel: (megabytes) => `Download model (~${megabytes} MB)`,
  modelIdle: 'The model opens when there is something to index or search.',
  modelOpening: 'Opening the model…',
  modelDownloading: (percent, loaded, total) =>
    `Downloading the model: ${percent}% (${loaded} of ${total} MB)`,
  modelReady: (device) => `Model ready (${device}).`,
  modelError: 'Could not open the model. We will try again later.',
  deviceWebGpu: 'WebGPU',
  deviceWasm: 'WASM',
  providerLabel: 'Preferred provider',
  providerHint:
    'In Automatic mode, chat starts with Gemini (Firebase AI Logic). On quota or service errors, the planned server fallback is Gemini → OpenAI → Anthropic, depending on configured keys. This version only uses Firebase AI Logic.',
  providerAuto: 'Automatic',
  providerOpenAi: 'OpenAI',
  providerAnthropic: 'Anthropic',
  providerGoogle: 'Google',
  providerLocal: 'On this device',
  providerGoogleAiLogic: 'Gemini (Firebase AI Logic)',
  queueTitle: 'Indexing for search',
  queueProgress: (indexed, total) => `${indexed} of ${total} items indexed`,
  statusOff: 'Turn on smart search to index the boxes.',
  statusScanning: 'Looking for changes…',
  statusIndexing: (current) => `Indexing ${current}…`,
  statusPaused: 'Paused on this device.',
  statusError: 'Indexing failed; we will try again in a few minutes.',
  statusDone: 'Everything is indexed.',
  statusWaiting: 'Waiting for the device to be idle.',
  pause: 'Pause',
  resume: 'Resume',
  reindex: 'Reindex everything',
  confirmReindex:
    'Generate the vectors of every box, item, photo and audio again? It may take a few minutes.',
  usageTitle: (month) => `Usage in ${month}`,
  usageLoading: 'Loading…',
  usageEmpty: 'No AI usage this month.',
  usageLine: (provider, model, requests, tokens) =>
    `${provider} · ${model}: ${requests} requests · ${tokens} tokens`,
  usageError: 'Could not load the usage.',
};

export default en;
