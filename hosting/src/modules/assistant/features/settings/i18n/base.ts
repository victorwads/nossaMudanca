import type { Translation } from '@wads.dev/i18n-ts';

export default interface AiSettingsTranslation extends Translation {
  unavailable: string;
  sectionsLabel: string;
  headerProgress: (done: string, total: string) => string;
  headerDownload: (percent: string) => string;
  headerQueues: Record<'search' | 'images' | 'audio' | 'reviews', string>;
  sections: Record<'general' | 'search' | 'images' | 'audio' | 'reviews', string>;
  servicesOff: string;
  openGeneral: string;
  cloudTitle: string;
  review: {
    title: string;
    hint: string;
    enabled: string;
    off: string;
    noMove: string;
    modelBlocked: string;
    processing: string;
    done: string;
    scanError: string;
    progress: (done: string, total: string) => string;
    failed: (count: number) => string;
    exhausted: (count: number) => string;
    failureItem: (box: string) => string;
    failureDetails: string;
    invalidResponse: string;
    cloudError: string;
    nanoError: string;
    activationHint: string;
    modelTitle: string;
    modelHint: string;
    providerLabel: string;
    followChat: (provider: string) => string;
    localUnavailable: string;
    contextError: string;
    allBoxesLabel: string;
    allBoxesDescription: string;
    autoTitle: string;
    autoQuestion: (codes: string) => string;
    openConversation: string;
    running: (count: number) => string;
    reasons: Record<
      | 'auth'
      | 'quota'
      | 'credits'
      | 'spendCap'
      | 'appCheck'
      | 'unavailable'
      | 'timeout'
      | 'nano'
      | 'nanoTools'
      | 'notReviewed'
      | 'stopped'
      | 'unknown',
      string
    >;
  };
  nanoModalities: Record<'text' | 'image' | 'audio', string>;
  nanoShort: (
    state: 'checking' | 'available' | 'downloadable' | 'downloading' | 'unavailable',
  ) => string;
  nanoSetupLink: string;
  nanoDownloadFor: (modality: string) => string;
  enabledLabel: string;
  enabledDescription: string;
  embeddingsLabel: string;
  embeddingsDescription: (megabytes: number) => string;
  modelIdle: string;
  modelOpening: string;
  modelDownloading: (percent: string, loaded: string, total: string) => string;
  modelReady: (device: string) => string;
  modelError: string;
  deviceWebGpu: string;
  deviceWasm: string;
  providerLabel: string;
  /** Explains what the selected Assistant provider does, shown under the picker. */
  providerHintAuto: string;
  providerHintSingle: string;
  /** Marks the model the app picks when the account makes no choice. */
  modelDefaultTag: string;
  mediaNoProvider: string;
  providerAuto: string;
  providerOpenAi: string;
  byok: Record<
    | 'title'
    | 'risk'
    | 'riskTitle'
    | 'billing'
    | 'missingHint'
    | 'requiredHint'
    | 'savedHint'
    | 'replace'
    | 'saved'
    | 'missing'
    | 'key'
    | 'save'
    | 'remove'
    | 'tier'
    | 'modelLabel'
    | 'modelHint'
    | 'flex'
    | 'standard'
    | 'flexHint'
    | 'defaultHint'
    | 'storageError'
    | 'accountHint'
    | 'loading'
    | 'syncing'
    | 'readError'
    | 'legacy'
    | 'migrate'
    | 'migrateDescription'
    | 'legacyHint'
    | 'legacyFieldHint'
    | 'removeLegacyDescription'
    | 'removeDescription'
    | 'cancel',
    string
  > & { modelAudioHint: (model: string) => string };
  /** Order in which the photo and audio queues try their providers; e.g. "Gemini Nano → OpenAI". */
  mediaRoute: (steps: string, count: number) => string;
  reviewOpenAiMissing: string;
  reviewAnthropicMissing: string;
  /** Card for the Anthropic key and model (General). */
  anthropic: Record<
    | 'title'
    | 'missing'
    | 'saved'
    | 'key'
    | 'replace'
    | 'save'
    | 'remove'
    | 'requiredHint'
    | 'missingHint'
    | 'savedHint'
    | 'accountHint'
    | 'loading'
    | 'syncing'
    | 'readError'
    | 'storageError'
    | 'modelLabel'
    | 'modelHint'
    | 'riskTitle'
    | 'risk'
    | 'billing'
    | 'removeDescription'
    | 'cancel',
    string
  >;
  providerAnthropic: string;
  providerAiStudio: string;
  providerLegacyCloud: string;
  providerNano: string;
  nano: {
    checking: string;
    ready: string;
    chatOnly: string;
    imageOnly: string;
    download: string;
    downloadable: string;
    downloading: string;
    downloadPercent: (percent: string) => string;
    downloadError: string;
    unavailable: Record<'desktop' | 'secure' | 'browser' | 'model', string>;
    photosPreparation: string;
    photosTitle: string;
    photosHint: string;
    photosProgress: (done: string, total: string) => string;
    photosNoMove: string;
    photosOff: string;
    photosLocalWaiting: string;
    photosProcessing: string;
    photosDone: string;
    photosScanError: string;
    photosCloudLabel: string;
    photosCloudDescription: string;
    photosLocalOnly: string;
    photosFailureDetails: string;
    photosConfirmTitle: string;
    photosConfirmDescription: string;
    photosConfirmScope: string;
    photosCancel: string;
    photosConfirmAllow: string;
    photosFailed: (count: number) => string;
    photosFailureLine: (count: number, reason: string) => string;
    photosExhausted: (count: number) => string;
    photosFailurePhoto: (boxCode: string, photoRef: string) => string;
    photosFailureReasons: Record<string, string>;
    photosAutoRetry: string;
    photosRetryNow: string;
  };
  mediaErrors: {
    clearErrors: string;
    clearAndRetry: string;
    clearTitle: string;
    clearDescription: string;
    clearOnly: string;
    clearTiming: string;
    clearKeepsPaused: string;
    cleared: string;
  };
  audio: {
    confirmAllow: string;
    title: string;
    hint: string;
    noMove: string;
    off: string;
    localWaiting: string;
    processing: string;
    done: string;
    scanError: string;
    cloudLabel: string;
    cloudDescription: string;
    localOnly: string;
    failureDetails: string;
    confirmTitle: string;
    confirmDescription: string;
    progress: (done: string, total: string) => string;
    failed: (count: number) => string;
    exhausted: (count: number) => string;
    failureItem: (box: string, id: string) => string;
    failureReasons: Record<string, string>;
  };
  providerLocal: string;
  queueTitle: string;
  queueProgress: (indexed: string, total: string) => string;
  statusOff: string;
  statusScanning: string;
  statusIndexing: (current: string) => string;
  statusPaused: string;
  statusError: string;
  statusDone: string;
  statusWaiting: string;
  pause: string;
  resume: string;
  reindex: string;
  confirmReindex: string;
  usageTitle: string;
  usageSummary: (month: string, tokens: string) => string;
  usageLoading: string;
  usageEmpty: string;
  usageMonth: string;
  usageTable: (month: string) => string;
  usageColumns: {
    provider: string;
    requests: string;
    input: string;
    cached: string;
    output: string;
    total: string;
  };
  usageTotal: string;
  usageEstimated: string;
  usageNotes: { estimated: string; noOutput: string; columns: string };
  usageError: string;
}
