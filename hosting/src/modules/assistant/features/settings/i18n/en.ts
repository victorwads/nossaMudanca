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
  cloudTitle: 'Cloud option',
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
    cloudError: 'The cloud provider could not review the box.',
    nanoError: 'Gemini Nano could not review the box.',
    cloudLabel: 'Allow sending text for reviews',
    cloudDescription:
      'Off by default and separate from automatic reviews. The chat provider may receive text only, never photo or audio files.',
    cloudLocalOnly: 'Gemini Nano does not send data to the cloud.',
    confirmTitle: 'Allow sharing text for reviews?',
    confirmDescription:
      'The chat cloud provider may receive item data, photo descriptions and text read from photos, and transcripts for boxes under review. Photos and audio files are not sent.',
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
    'Automatic can use Nano or a Google cloud model. To keep chat on your device, choose Gemini Nano. Queue uploads have separate permissions.',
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
      'Off by default. If you allow it, Google Vertex AI receives a copy of the photo when on-device analysis fails.',
    photosLocalOnly:
      'Unavailable with the Gemini Nano provider: it analyzes photos only on this device.',
    photosFailureDetails: 'View failed photos',
    photosConfirmTitle: 'Allow photos to be sent?',
    photosConfirmDescription:
      'If on-device analysis fails, Google Vertex AI will receive a resized copy of the image without metadata to describe it and read visible text. This applies to pending and future box and item photos.',
    photosConfirmScope:
      'Permission applies to your account on all devices. Turn this option off to stop future uploads. It does not undo past uploads.',
    photosCancel: 'Cancel',
    photosConfirmAllow: 'Allow sending',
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
      'Off by default. If you allow it, Google Vertex AI receives the segments that cannot be transcribed on your device.',
    localOnly: 'Unavailable with the Gemini Nano provider: it only transcribes on this device.',
    failureDetails: 'View failed recordings',
    confirmTitle: 'Allow recordings to be sent?',
    confirmDescription:
      'If a segment cannot be transcribed on your device, it will be sent to Google Vertex AI for transcription. This includes pending and future box recordings.',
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
      cloud: 'Google Vertex AI could not transcribe the segment.',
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
  usageEstimatedTokens: (tokens) => `${tokens} (estimated)`,
  usageLine: (provider, model, requests, tokens) =>
    `${provider} · ${model}: ${requests} requests · ${tokens} tokens`,
  usageError: 'Could not load the usage.',
};

export default en;
