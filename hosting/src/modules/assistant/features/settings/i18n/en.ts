import type AiSettingsTranslation from './base';

const en: AiSettingsTranslation = {
  unavailable: 'Sign in to use the AI features.',
  sectionsLabel: 'AI sections',
  headerProgress: (done, total) => `${done} of ${total}`,
  headerQueues: { search: 'Search index', images: 'Photos', audio: 'Audio', reviews: 'Reviews' },
  sections: {
    general: 'General',
    search: 'Search',
    images: 'Images',
    audio: 'Audio',
    reviews: 'Reviews',
  },
  servicesOff: 'AI services are off for your account.',
  openGeneral: 'Open General',
  cloudTitle: 'Google AI permission',
  indexNeedsDownload: 'Indexing starts after the model is downloaded.',
  review: {
    title: 'Item review queue',
    hint: 'AI can add and correct items in a box. It does not delete items or change photos or recordings.',
    enabled: 'Review items automatically',
    off: 'Automatic item review is off.',
    noMove: 'Open a shared move to review items.',
    modelBlocked:
      'No eligible model is available. Check Gemini Nano and the provider under General.',
    processing: 'Reviewing items…',
    done: 'No boxes ready right now. Boxes with pending media wait for the Images and Audio queues.',
    scanError: 'Could not check boxes. Check your connection and try again.',
    failureDetails: 'View failed boxes',
    invalidResponse: 'The model did not return valid item changes.',
    cloudError: 'Google AI could not review the box.',
    nanoError: 'Gemini Nano could not review the box.',
    cloudLabel: 'Allow sending text for reviews',
    cloudDescription:
      'Off by default. Allows sending text to the selected provider without attaching photos or recordings.',
    cloudLocalOnly: 'Gemini Nano does not send data to the cloud.',
    confirmTitle: 'Send text to a cloud provider?',
    confirmDescription:
      'The selected provider may receive item data, photo descriptions, text read from photos, and transcripts. If reviews follow Automatic chat, text may go to OpenAI (with a key in this browser) or Google AI. OpenAI usage is billed to your project. No photo or audio files are sent.',
    progress: (done, total) => `${done} of ${total} boxes reviewed`,
    failed: (count) => (count === 1 ? '1 box failed' : `${count} boxes failed`),
    exhausted: (count) =>
      count === 1 ? '1 box reached the retry limit.' : `${count} boxes reached the retry limit.`,
    failureItem: (code) => `Box ${code}`,
    activationHint:
      'A box joins the queue only when all photo descriptions, text read from photos, and audio transcripts are ready.',
    modelTitle: 'Assistant provider',
    modelHint:
      'Choose Gemini Nano to review on your device only. If you follow the chat setting, cloud use still requires permission.',
    providerLabel: 'Review model',
    followChat: (provider) => `Follow chat (${provider})`,
    localUnavailable:
      'Gemini Nano is not ready on this device. Check General. Reviews will not use the cloud.',
    contextError:
      'This box exceeds Gemini Nano’s context even in smaller parts. No changes were applied.',
    confirmAllow: 'Allow text',
    cloudTitle: 'Sharing permission',
    openAiConfirmTitle: 'Send text to OpenAI?',
    openAiConfirmDescription:
      'OpenAI may receive item data, photo descriptions, text read from photos, and transcripts. No photo or audio files are sent. A key in this browser is required, and usage is billed to your OpenAI project.',
    googleConfirmTitle: 'Send text to Google AI?',
    googleConfirmDescription:
      'Google AI may receive item data, photo descriptions, text read from photos, and transcripts. No photo or audio files are sent.',
  },
  nanoModalities: { text: 'Chat and reviews', image: 'Images', audio: 'Audio' },
  nanoShort: (state) =>
    ({
      checking: 'Checking…',
      available: 'Ready',
      downloadable: 'Download needed',
      downloading: 'Downloading…',
      unavailable: 'Unavailable',
    })[state],
  nanoSetupLink: 'Set up Gemini Nano',
  nanoSetupHint:
    'Check availability in this browser and download the model for the features you want to use.',
  nanoDownloadFor: (mode) => `Download for ${mode}`,
  enabledLabel: 'AI services',
  enabledDescription:
    'Turns on AI features for your account. Media uploads for AI analysis require separate permission.',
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
  providerLabel: 'Assistant provider',
  providerHint:
    'Automatic tries Gemini Nano, OpenAI if this browser has a key, and finally Google AI. The chat choice does not authorize queue uploads.',
  providerAuto: 'Automatic',
  providerOpenAi: 'OpenAI (your key)',
  reviewOpenAiMissing: 'Add your OpenAI key under General to use it for reviews.',
  byok: {
    title: 'OpenAI (your key)',
    risk: 'The key does not sync. Anyone with access to this browser profile, or a malicious extension or script, could copy it. Use a restricted project key and avoid shared devices.',
    saved: 'Key saved in this browser',
    missing: 'No key in this browser',
    key: 'OpenAI API key',
    save: 'Save key',
    remove: 'Remove key',
    tier: 'Processing tier',
    flex: 'Flex · lower cost',
    standard: 'Standard · shorter wait',
    flexHint:
      'Flex costs less, but responses can take longer and capacity may be temporarily unavailable.',
    defaultHint: 'Standard uses OpenAI’s regular rate and avoids the extra wait of Flex.',
    storageError: 'Could not update the local settings.',
    model: (model) => `Fixed model: ${model}`,
    riskTitle: 'Storing a key in your browser has risks',
    billing:
      'When OpenAI is used, this browser sends request data and tool results directly to OpenAI. API usage is billed to your OpenAI project.',
    missingHint:
      'Without a key, Automatic skips OpenAI. Saving a key adds OpenAI as a paid option in Automatic.',
    savedHint: 'The saved key is not shown or validated here. Enter a new key only to replace it.',
    replace: 'New OpenAI API key',
  },
  providerAnthropic: 'Anthropic (server, coming soon)',
  providerAiStudio: 'Google AI',
  providerLegacyCloud: 'Earlier cloud usage',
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
      desktop: 'This Gemini Nano feature requires Chrome on a computer.',
      secure: 'Unavailable: open the app over a secure connection (HTTPS).',
      browser:
        'Gemini Nano is unavailable in this browser. Try the latest version of Chrome on a computer.',
      model:
        'Chrome has not made the model available on this device. Check your Chrome settings and free storage.',
    },
    photosPreparation:
      'The app scales down the copy used for analysis and removes metadata such as location. The original photo is unchanged.',
    photosTitle: 'Photo queue',
    photosHint:
      'The queue describes box and item photos and reads visible text. Analysis runs on your device by default. The queue runs on any screen while an app tab is visible.',
    photosProgress: (done, total) => `${done} of ${total} photos processed`,
    photosNoMove: 'Open a shared move to process photos.',
    photosOff: 'Turn on AI services to process photos.',
    photosLocalWaiting:
      'Waiting for Gemini Nano image support. No photos will be sent for cloud analysis.',
    photosProcessing: 'Describing photos and reading their text…',
    photosDone: 'No pending photos remain.',
    photosScanError: 'Could not find the photos. Check your connection and try again.',
    photosCloudLabel: 'Allow cloud photo analysis',
    photosCloudDescription:
      'Off by default. If you allow it, Google AI receives a copy of the photo when on-device analysis fails.',
    photosLocalOnly:
      'Unavailable with the Gemini Nano provider: it analyzes photos only on this device.',
    photosFailureDetails: 'View failed photos',
    photosConfirmTitle: 'Send photos to Google AI?',
    photosConfirmDescription:
      'If on-device analysis fails, Google AI will receive a resized copy of the image without metadata to describe it and read visible text. This applies to pending and future box and item photos.',
    photosConfirmScope:
      'Applies to your account across devices. Turn this option off to stop future uploads; it does not undo earlier uploads.',
    photosCancel: 'Cancel',
    photosConfirmAllow: 'Allow photos',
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
      cloud: 'Google AI could not analyze the photo.',
      appCheck: 'Could not verify access to Google AI (App Check).',
      quota: 'Google AI reached its usage limit.',
      invalidResponse: 'AI did not return a valid description and text.',
      save: 'Could not save the result.',
      timeout: 'Processing took too long.',
    },
    photosAutoRetry: 'Keep the app visible for the remaining automatic retries.',
    photosRetryNow: 'Retry now',
  },
  mediaErrors: {
    clearErrors: 'Clear errors',
    clearAndRetry: 'Clear and retry',
    clearTitle: 'Clear queue errors?',
    clearDescription:
      'This clears error records and resets retry counts on this device. No files or saved results will be deleted.',
    clearOnly: 'Clear only',
    clearTiming:
      'Clear only does not retry immediately. The queue checks again when the local replica changes.',
    clearKeepsPaused: 'The queue stays paused until you select Resume.',
    cleared: 'Errors cleared on this device.',
  },
  audio: {
    confirmAllow: 'Allow clips',
    title: 'Transcription queue',
    hint: 'The queue creates transcripts of box recordings. Transcription runs on your device by default. The queue runs on any screen while an app tab is visible.',
    noMove: 'Open a shared move to transcribe audio.',
    off: 'Turn on AI services to transcribe audio.',
    localWaiting:
      'Waiting for Gemini Nano audio support. No recordings will be sent for cloud transcription.',
    processing: 'Transcribing recordings…',
    done: 'No pending recordings remain.',
    scanError: 'Could not find recordings. Check your connection and try again.',
    cloudLabel: 'Allow cloud audio transcription',
    cloudDescription:
      'Off by default. If you allow it, Google AI receives the segments that cannot be transcribed on your device.',
    localOnly: 'Unavailable with the Gemini Nano provider: it only transcribes on this device.',
    failureDetails: 'View failed recordings',
    confirmTitle: 'Send clips to Google AI?',
    confirmDescription:
      'If a segment cannot be transcribed on your device, it will be sent to Google AI for transcription. This includes pending and future box recordings.',
    progress: (done, total) => `${done} of ${total} recordings transcribed`,
    failed: (count) =>
      count === 1
        ? '1 recording could not be transcribed'
        : `${count} recordings could not be transcribed`,
    exhausted: (count) =>
      count === 1
        ? '1 recording reached the automatic retry limit.'
        : `${count} recordings reached the automatic retry limit.`,
    failureItem: (box, id) => `Box ${box} · Recording ${id}`,
    failureReasons: {
      download: 'Could not download the recording from storage.',
      decode: 'The recording is damaged or uses an unsupported format.',
      nanoUnavailable: 'Gemini Nano is not ready for audio.',
      nano: 'Gemini Nano could not transcribe the recording.',
      cloud: 'Google AI could not transcribe the segment.',
      invalidResponse: 'AI did not return a valid transcript.',
    },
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
  reindex: 'Rebuild index',
  confirmReindex:
    'Rebuild the search index for boxes, items, photos and recordings? This can take a few minutes.',
  usageTitle: (month) => `Usage in ${month}`,
  usageLoading: 'Loading…',
  usageEmpty: 'No AI usage this month.',
  usageCachedTokens: (uncached, cached) => `${uncached} new + ${cached} reused (cached)`,
  usageEstimatedTokens: (tokens) => `${tokens} (estimated)`,
  usageLine: (provider, model, requests, tokens) =>
    `${provider} · ${model}: ${requests} requests · ${tokens} tokens`,
  usageError: 'Could not load the usage.',
};

export default en;
