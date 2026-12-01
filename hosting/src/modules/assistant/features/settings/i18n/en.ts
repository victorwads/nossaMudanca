import type AiSettingsTranslation from './base';

const en: AiSettingsTranslation = {
  unavailable: 'Sign in to use the AI features.',
  sectionsLabel: 'AI sections',
  headerProgress: (done, total) => `${done} of ${total}`,
  headerDownload: (percent) => `Downloading ${percent}%`,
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
    progress: (done, total) => `${done} of ${total} boxes reviewed`,
    failed: (count) => (count === 1 ? '1 box failed' : `${count} boxes failed`),
    exhausted: (count) =>
      count === 1 ? '1 box reached the retry limit.' : `${count} boxes reached the retry limit.`,
    failureItem: (code) => `Box ${code}`,
    activationHint:
      'A box joins the queue only when all photo descriptions, text read from photos, and audio transcripts are ready.',
    modelTitle: 'Review model',
    modelHint:
      'Reviews use the same provider as the Assistant. Choose Gemini Nano to review on your device only.',
    providerLabel: 'Provider',
    followChat: (provider) => `Follow chat (${provider})`,
    localUnavailable:
      'Gemini Nano is not ready on this device. Check General. Reviews will not use the cloud.',
    contextError:
      'This box exceeds Gemini Nano’s context even in smaller parts. No changes were applied.',
    allBoxesLabel: 'Review boxes from all members',
    allBoxesDescription:
      'Off: only reviews boxes you worked on, so two members do not review the same box.',
    autoTitle: 'Automatic review',
    autoQuestion: (codes) =>
      `Review the boxes pending review: ${codes}. One at a time, register the items and fill in the box name and description when missing.`,
    openConversation: 'Open review conversation',
    running: (count) => (count === 1 ? '1 review running' : `${count} reviews running`),
    reasons: {
      auth: 'Invalid key or no permission',
      quota: 'Provider usage limit reached',
      credits: 'No provider credits',
      spendCap: 'Cloud spending limit reached',
      appCheck: 'App verification failed',
      unavailable: 'Provider unavailable',
      timeout: 'Timed out',
      nano: 'Gemini Nano failed',
      nanoTools: 'Gemini Nano tools are not enabled in this browser',
      notReviewed: 'The AI finished without marking the box as reviewed',
      stopped: 'Review stopped',
      unknown: 'Unknown error',
    },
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
  nanoDownloadFor: (mode) => `Download for ${mode}`,
  enabledLabel: 'AI services',
  enabledDescription:
    'Turns on AI features for your account. Media uploads for AI analysis require separate permission.',
  embeddingsLabel: 'Smart search on this device',
  embeddingsDescription: (megabytes) =>
    `Find boxes by meaning. The app downloads the model (~${megabytes} MB) automatically and runs search on this device.`,
  modelIdle: 'Preparing local search…',
  modelOpening: 'Preparing the model…',
  modelDownloading: (percent, loaded, total) =>
    `Downloading the model: ${percent}% (${loaded} of ${total} MB)`,
  modelReady: (device) => `Model ready (${device}).`,
  modelError: 'Could not open the model. We will try again later.',
  deviceWebGpu: 'WebGPU',
  deviceWasm: 'WASM',
  providerLabel: 'Assistant provider',
  providerHint: 'Cloud permissions for queues are separate.',
  providerAuto: 'Automatic',
  providerOpenAi: 'OpenAI (your key)',
  reviewOpenAiMissing: 'Add your OpenAI key under General to use it for reviews.',
  reviewAnthropicMissing: 'Add your Anthropic key under General to use it for reviews.',
  anthropic: {
    title: 'Anthropic (your key)',
    saved: 'Key saved to your account',
    missing: 'No key on your account',
    key: 'Anthropic API key',
    replace: 'New Anthropic API key',
    save: 'Save key',
    remove: 'Remove key',
    requiredHint: 'Paste your key to use the Assistant with Anthropic.',
    missingHint: 'Without a key, Automatic skips Anthropic. Usage is billed to your project.',
    savedHint: 'The saved key is not shown or validated here. Fill in only to replace it.',
    accountHint: 'The key stays on your account and syncs to the devices you sign in on.',
    loading: 'Loading the account key…',
    syncing: 'Syncing key…',
    readError: 'Could not read the key on your account.',
    storageError: 'Could not finish changing the key. Check your connection and try again.',
    modelLabel: 'Model',
    modelHint:
      'Applies to chat, reviews and photo analysis. Without a choice, the app uses the newest Haiku available to your account. Recordings never use Anthropic: it does not take audio.',
    riskTitle: 'Risks of storing an API key',
    risk: 'People with access to your account, your browser profile or malicious scripts and extensions can copy the key. Use a restricted workspace key. Organizations with zero data retention or a customer-managed encryption key block direct browser calls.',
    billing:
      'When Anthropic is used, this browser sends the request data and tool results directly. API usage is billed to your Anthropic project.',
    removeDescription:
      'Remove it from the account and synced devices? This does not revoke the key at Anthropic.',
    cancel: 'Cancel',
  },
  byok: {
    title: 'OpenAI (your key)',
    risk: 'Someone with access to your account or browser profile, or malicious scripts and extensions, could copy the key. Use a restricted project key.',
    saved: 'Key saved to your account',
    missing: 'No key on your account',
    key: 'OpenAI API key',
    save: 'Save key',
    remove: 'Remove key',
    tier: 'Processing tier',
    flex: 'Flex · lower cost',
    standard: 'Standard · shorter wait',
    flexHint:
      'Flex costs less, but responses can take longer and capacity may be temporarily unavailable.',
    defaultHint: 'Standard uses OpenAI’s regular rate and avoids the extra wait of Flex.',
    storageError: 'Could not complete the key update. Check your connection and try again.',
    modelLabel: 'Model',
    modelHint:
      'Applies to chat, reviews and photo analysis. Without a choice, the app uses the newest Luna available to your account.',
    modelAudioHint: (model) =>
      `Recordings use the ${model} transcription model, which does not depend on this choice.`,
    riskTitle: 'Risks of saving an API key',
    billing:
      'When OpenAI is used, this browser sends request data and tool results directly to OpenAI. API usage is billed to your OpenAI project.',
    missingHint: 'Without a key, Automatic skips OpenAI. Usage is billed to your project.',
    requiredHint: 'Paste your key to use OpenAI in the Assistant.',
    savedHint: 'The saved key is not shown or validated here. Enter a new key only to replace it.',
    replace: 'New OpenAI API key',
    accountHint: 'The key is saved to your account and syncs to devices where you sign in.',
    loading: 'Loading account key…',
    syncing: 'Syncing key…',
    readError: 'Could not load the account key.',
    legacy: 'Legacy key in this browser',
    migrate: 'Sync legacy key',
    legacyHint: 'This key is saved only in this browser. Sync it to use it on all your devices.',
    legacyFieldHint: 'Or paste another key to save it straight to your account.',
    removeLegacyDescription:
      'Remove the legacy key from this browser? This does not revoke the key at OpenAI.',
    migrateDescription:
      'Copy the existing browser key to your account? After saving, the app removes the old browser copy.',
    removeDescription:
      'Remove the key from your account and synced devices? This does not revoke the key at OpenAI.',
    cancel: 'Cancel',
  },
  mediaRoute: (steps) => `Analysis order on this device: ${steps}.`,
  providerAnthropic: 'Anthropic (your key)',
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
  usageTitle: 'AI usage',
  usageSummary: (month, tokens) => `${month} · ${tokens} tokens`,
  usageLoading: 'Loading…',
  usageEmpty: 'No AI usage this month.',
  usageMonth: 'Month',
  usageTable: (month) => `AI usage in ${month}`,
  usageColumns: {
    provider: 'Provider · model',
    requests: 'Requests',
    input: 'Input (uncached)',
    cached: 'Cached input',
    output: 'Output',
    total: 'Total tokens',
  },
  usageTotal: 'Month total',
  usageEstimated: 'Estimated value',
  usageNotes: {
    estimated: '≈ Gemini Nano estimate, including in the monthly total.',
    noOutput: '— not applicable or not recorded.',
    columns: 'Total tokens = uncached input + cached input + output.',
  },
  usageError: 'Could not load the usage.',
};

export default en;
