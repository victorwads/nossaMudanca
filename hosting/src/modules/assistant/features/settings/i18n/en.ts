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
    'Automatic tries Nano for replies without tools, then Vertex AI and AI Studio. The Gemini Nano option does not send chat to the cloud. OpenAI and Anthropic are not available yet.',
  providerAuto: 'Automatic',
  providerOpenAi: 'OpenAI (server, coming soon)',
  providerAnthropic: 'Anthropic (server, coming soon)',
  providerAiStudio: 'Google · AI Studio (Gemini Developer API)',
  providerVertex: 'Google · Vertex AI',
  providerNano: 'Gemini Nano (on this device)',
  nano: {
    checking: 'Checking Gemini Nano…',
    ready: 'Available for chat and photos.',
    chatOnly: 'Available for chat. Images are unavailable in this Chrome browser.',
    imageOnly: 'Available for photos. Chat is unavailable in this Chrome browser.',
    download: 'Download Gemini Nano',
    downloadable: 'Not downloaded yet. Chrome needs to download the model once.',
    downloading: 'Downloading Gemini Nano…',
    downloadPercent: (percent) => `Downloading Gemini Nano: ${percent}%`,
    downloadError: 'Could not download. Check free space and use an unmetered connection.',
    unavailable: {
      desktop: 'Unavailable: only on Chrome for desktop.',
      secure: 'Unavailable: open the app over a secure connection (HTTPS).',
      browser:
        'Unavailable: the Prompt API is not enabled in this Chrome browser. Update Chrome and check the flags.',
      model:
        'Unavailable: Chrome did not make the model available. Check hardware, free space, flags, and browser policies.',
    },
    photosTitle: 'Photo description and text recognition',
    photosHint: 'While this page is open, the app tries Gemini Nano on this device first.',
    photosProgress: (done, total) => `${done} of ${total} photos processed`,
    photosNoMove: 'Open a shared move to process photos.',
    photosOff: 'Turn on AI services to process photos.',
    photosLocalWaiting:
      'Gemini Nano is not ready for images in this Chrome browser. No photos will be sent for analysis.',
    photosProcessing: 'Describing photos and reading their text…',
    photosDone: 'No pending photos remain.',
    photosScanError: 'Could not find the photos. Check your connection and try again.',
    photosCloudLabel: 'Allow cloud photo analysis',
    photosCloudDescription:
      'If Gemini Nano cannot analyze a photo, the app sends the image to Google Vertex AI. This permission applies to your account.',
    photosLocalOnly:
      'The Gemini Nano provider keeps photo analysis on this device without sending photos to the cloud.',
    photosFailed: (count) =>
      count === 1 ? '1 photo could not be processed' : `${count} photos could not be processed`,
    photosFailureLine: (count, reason) => `${count} · ${reason}`,
    photosExhausted: (count) =>
      count === 1
        ? '1 photo reached the automatic retry limit.'
        : `${count} photos reached the automatic retry limit.`,
    photosFailurePhoto: (boxCode, photoRef) => `Box ${boxCode} · Photo ${photoRef}`,
    photosFailureReasons: {
      download: 'Could not download the photo from storage.',
      decode: 'The image is damaged or uses an unsupported format.',
      nanoUnavailable: 'Gemini Nano is not ready for images.',
      nano: 'Gemini Nano could not analyze the photo.',
      cloud: 'Google Vertex AI could not analyze the photo.',
      appCheck: 'Could not verify access to Google Vertex AI (App Check).',
      quota: 'Google Vertex AI reached its usage limit.',
      invalidResponse: 'AI did not return a valid description and text.',
      save: 'Could not save the result.',
      timeout: 'Processing took too long.',
    },
    photosAutoRetry: 'Photos with attempts left will be retried on this page.',
    photosRetryNow: 'Retry now',
  },
  providerLocal: 'On this device',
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
