import type { Translation } from '@wads.dev/i18n-ts';

export default interface AiSettingsTranslation extends Translation {
  unavailable: string;
  enabledLabel: string;
  enabledDescription: string;
  embeddingsLabel: string;
  embeddingsDescription: (megabytes: number) => string;
  confirmDownload: (megabytes: number) => string;
  downloadNeeded: (megabytes: number) => string;
  downloadModel: (megabytes: number) => string;
  modelIdle: string;
  modelOpening: string;
  modelDownloading: (percent: string, loaded: string, total: string) => string;
  modelReady: (device: string) => string;
  modelError: string;
  deviceWebGpu: string;
  deviceWasm: string;
  providerLabel: string;
  providerHint: string;
  providerAuto: string;
  providerOpenAi: string;
  providerAnthropic: string;
  providerGoogle: string;
  providerLocal: string;
  /** Rótulo do consumo do chat via Firebase AI Logic (provider "google-ai-logic"). */
  providerGoogleAiLogic: string;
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
  usageTitle: (month: string) => string;
  usageLoading: string;
  usageEmpty: string;
  usageLine: (provider: string, model: string, requests: string, tokens: string) => string;
  usageError: string;
}
