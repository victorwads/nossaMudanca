import { useEffect, useMemo, useState } from 'react';
import type { SelectOption } from '@design/forms';
import { useNavigate, useSearchParams } from 'react-router';
import {
  AI_SECTIONS,
  aiSettingsSection,
  aiSettingsSectionQuery,
} from '../models/aiSettingsSection';
import { settingsPaths } from '@/modules/shell';
import { getFirebase } from '@/shared/config/firebase';
import { formatMegabytes } from '@/shared/format/bytes';
import { useTranslation } from '@/shared/i18n';
import { useNanoStatus } from '../../nano/hooks/useNanoStatus';
import { downloadNano, nanoNoticeKind, type NanoMode } from '../../nano/services/nanoModel';
import { nanoToolCallingEnabled } from '../../nano/services/nanoTools';
import { useMediaQueues } from '../../background-queues/context/mediaQueuesContext';
import { mediaQueueSettings } from './mediaQueueSettings.viewmodel';
import { useEmbeddings } from '../../embeddings/context/embeddingsContext';
import { EMBEDDING_MODEL } from '../../embeddings/models/embeddingModel';
import { usagePeriod, usageTokens, type AiUsage } from '../../usage/models/aiUsage';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import { useAiSettings } from '../context/aiSettingsContext';
import { AI_TEXT_PROVIDERS, isAiTextProvider, type AiTextProvider } from '../models/aiSettings';

type UsageState =
  { key: string; status: 'ready'; usage: AiUsage[] } | { key: string; status: 'error' };

export function useAiSettingsPanelViewModel() {
  const { scoped: t, current } = useTranslation((translation) => translation.assistant.settings);
  const [query] = useSearchParams();
  const navigate = useNavigate();
  const section = aiSettingsSection(query.get('section'));
  const tabs = AI_SECTIONS.map((id) => ({
    id,
    label: t.sections[id],
    selected: section === id,
    onSelect: () => {
      if (section !== id) void navigate({ search: aiSettingsSectionQuery(id, query) });
    },
  }));
  const ai = useAiSettings();
  const embeddings = useEmbeddings();
  const { settings } = ai;
  const nanoText = useNanoStatus('text');
  const { photoQueue, audioQueue, nanoImage, nanoAudio, review } = useMediaQueues();
  const localOnly = settings.textProvider === 'gemini-nano-local';
  const allowCloud = settings.photoCloudFallback && !localOnly;
  const allowAudioCloud = settings.audioCloudFallback && !localOnly;
  const [download, setDownload] = useState<{ mode: NanoMode; progress: number | 'error' } | null>(
    null,
  );
  const megabytes = EMBEDDING_MODEL.downloadMegabytes;
  const period = usagePeriod(new Date());
  const usageKey = `${ai.uid ?? ''}|${period}`;
  const [usage, setUsage] = useState<UsageState | null>(null);

  useEffect(() => {
    const firebase = getFirebase();
    if (!firebase || !ai.uid) return;
    return createAiUsageService(firebase.db, ai.uid).subscribeMonth(
      period,
      (list) => {
        setUsage({ key: usageKey, status: 'ready', usage: list });
      },
      () => {
        setUsage({ key: usageKey, status: 'error' });
      },
    );
  }, [ai.uid, period, usageKey]);

  const number = useMemo(() => new Intl.NumberFormat(current.locale), [current.locale]);
  const providerLabels: Record<AiTextProvider | 'local', string> = {
    auto: t.providerAuto,
    openai: t.providerOpenAi,
    anthropic: t.providerAnthropic,
    'google-ai-studio': t.providerAiStudio,
    'gemini-nano-local': t.providerNano,
    local: t.providerLocal,
  };
  /** Provedores que só aparecem no consumo (não são opção de preferência). */
  const usageLabels: Record<string, string> = {
    ...providerLabels,
    'google-ai-logic': t.providerAiStudio,
    // Keep historical usage distinct from the current provider.
    'google-vertex': t.providerLegacyCloud,
    google: t.providerAiStudio,
  };
  const providerOptions: SelectOption[] = AI_TEXT_PROVIDERS.map((value) => ({
    value,
    label: providerLabels[value],
  }));

  const freshUsage = usage?.key === usageKey ? usage : null;
  const usageLines =
    freshUsage?.status === 'ready'
      ? freshUsage.usage
          .filter((entry) => entry.requests > 0 || usageTokens(entry) > 0)
          .map((entry) =>
            t.usageLine(
              usageLabels[entry.provider] ?? entry.provider,
              entry.model,
              number.format(entry.requests),
              entry.estimatedRequests > 0
                ? t.usageEstimatedTokens(number.format(usageTokens(entry)))
                : entry.cachedInputTokens > 0
                  ? t.usageCachedTokens(
                      number.format(usageTokens(entry) - entry.cachedInputTokens),
                      number.format(entry.cachedInputTokens),
                    )
                  : number.format(usageTokens(entry)),
            ),
          )
      : [];
  const monthLabel = new Intl.DateTimeFormat(current.locale, {
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  const { model, status } = embeddings;
  const mb = (bytes: number) => formatMegabytes(bytes, current.locale);
  const modelLine = !embeddings.active
    ? null
    : model.status === 'loading'
      ? model.total > 0
        ? t.modelDownloading(
            number.format(Math.floor((model.loaded / model.total) * 100)),
            mb(model.loaded),
            mb(model.total),
          )
        : t.modelOpening
      : model.status === 'ready'
        ? t.modelReady(model.device === 'webgpu' ? t.deviceWebGpu : t.deviceWasm)
        : model.status === 'error'
          ? t.modelError
          : t.modelIdle;

  const statusLine = !embeddings.active
    ? t.statusOff
    : embeddings.paused || status.phase === 'paused'
      ? t.statusPaused
      : status.phase === 'scanning'
        ? t.statusScanning
        : status.phase === 'indexing'
          ? t.statusIndexing(status.current ?? '')
          : status.phase === 'error'
            ? t.statusError
            : status.total > 0 && status.indexed >= status.total
              ? t.statusDone
              : t.statusWaiting;

  const embeddingsOn = settings.enabled && settings.onDeviceEmbeddings;

  const modalities = { text: nanoText, image: nanoImage, audio: nanoAudio };
  const downloading = typeof download?.progress === 'number';
  const percent =
    typeof download?.progress === 'number' ? Math.round(download.progress * 100) : null;
  const nanoRows = (['text', 'image', 'audio'] as const).map((id) => {
    const status = modalities[id];
    const state = status?.state ?? 'checking';
    return {
      id,
      label: t.nanoModalities[id],
      state,
      short: t.nanoShort(state),
      detail: status?.state === 'unavailable' ? t.nano.unavailable[status.reason] : null,
      canDownload:
        settings.enabled && !downloading && (state === 'downloadable' || state === 'downloading'),
      download: () => {
        setDownload({ mode: id, progress: 0 });
        void downloadNano(id, (value) =>
          setDownload({ mode: id, progress: Math.max(0, Math.min(1, value)) }),
        ).then(
          () => setDownload(null),
          () => setDownload({ mode: id, progress: 'error' }),
        );
      },
    };
  });
  const reviewLocalOnly = review.selected === 'gemini-nano-local';
  const labels = {
    paused: t.statusPaused,
    checking: t.nano.checking,
    scanning: t.statusScanning,
    pause: t.pause,
    resume: t.resume,
  };
  const commonCopy = {
    ...t.mediaErrors,
    autoRetry: t.nano.photosAutoRetry,
    retryNow: t.nano.photosRetryNow,
    cancel: t.nano.photosCancel,
    confirmScope: t.nano.photosConfirmScope,
    confirmAllow: t.nano.photosConfirmAllow,
  };
  const photoCopy = {
    title: t.nano.photosTitle,
    hint: t.nano.photosHint,
    noMove: t.nano.photosNoMove,
    off: t.nano.photosOff,
    waiting: t.nano.photosLocalWaiting,
    processing: t.nano.photosProcessing,
    scanError: t.nano.photosScanError,
    done: t.nano.photosDone,
    failed: t.nano.photosFailed,
    exhausted: t.nano.photosExhausted,
    failureItem: t.nano.photosFailurePhoto,
    failureReasons: t.nano.photosFailureReasons,
    progress: t.nano.photosProgress,
    failureDetails: t.nano.photosFailureDetails,
    cloudLabel: t.nano.photosCloudLabel,
    confirmTitle: t.nano.photosConfirmTitle,
    confirmDescription: t.nano.photosConfirmDescription,
    ...commonCopy,
    ...labels,
  };
  const audioCopy = {
    ...t.audio,
    ...labels,
    ...commonCopy,
    confirmAllow: t.audio.confirmAllow,
    waiting: t.audio.localWaiting,
    failureReasons: { ...t.nano.photosFailureReasons, ...t.audio.failureReasons },
  };
  return {
    t,

    section,
    tabs,
    nano: {
      rows: nanoRows,
      toolsMissing: nanoText?.state === 'available' && !nanoToolCallingEnabled(),
      generalLink: settingsPaths.ai + aiSettingsSectionQuery('general', query) + '#gemini-nano',
      notice: nanoNoticeKind(nanoText, nanoImage) ?? nanoNoticeKind(nanoAudio, null),
      progress: percent,
      progressLine: percent !== null ? t.nano.downloadPercent(number.format(percent)) : null,
      error: download?.progress === 'error' && modalities[download.mode]?.state !== 'available',
    },
    review: {
      ...review,
      provider: settings.itemReviewProvider,
      providerOptions: [
        { value: 'chat', label: t.review.followChat(providerLabels[settings.textProvider]) },
        { value: 'gemini-nano-local', label: t.providerNano },
        { value: 'openai', label: t.providerOpenAi },
      ],
      setProvider: (value: string) => {
        if (value === 'chat' || value === 'gemini-nano-local' || value === 'openai')
          ai.update({ itemReviewProvider: value });
      },
      enabledOnAccount: settings.itemReviewEnabled,
      setEnabled: (value: boolean) => ai.update({ itemReviewEnabled: value }),
      cloudAllowed: settings.itemReviewCloud && !reviewLocalOnly,
      confirmTitle:
        review.selected === 'openai'
          ? t.review.openAiConfirmTitle
          : review.selected === 'google-ai-studio'
            ? t.review.googleConfirmTitle
            : t.review.confirmTitle,
      confirmDescription:
        review.selected === 'openai'
          ? t.review.openAiConfirmDescription
          : review.selected === 'google-ai-studio'
            ? t.review.googleConfirmDescription
            : t.review.confirmDescription,
      cloudDisabled: !settings.enabled || reviewLocalOnly,
      cloudDescription: reviewLocalOnly ? t.review.cloudLocalOnly : t.review.cloudDescription,
      setCloud: (value: boolean) => {
        if (!reviewLocalOnly) ai.update({ itemReviewCloud: value });
      },
      showMediaLinks:
        review.enabled &&
        !review.queue.paused &&
        review.ready &&
        review.queue.progress.phase === 'done' &&
        review.queue.progress.total === 0 &&
        review.queue.progress.failed === 0,
      status: !settings.itemReviewEnabled
        ? t.review.off
        : !review.queue.hasMove
          ? t.review.noMove
          : review.queue.paused
            ? t.statusPaused
            : !review.ready
              ? reviewLocalOnly
                ? t.review.localUnavailable
                : review.selected === 'openai' && !review.hasOpenAiKey
                  ? t.reviewOpenAiMissing
                  : t.review.modelBlocked
              : review.queue.progress.phase === 'scanError'
                ? t.review.scanError
                : review.queue.progress.phase === 'processing'
                  ? t.review.processing
                  : review.queue.progress.phase === 'done' && !review.queue.progress.failed
                    ? t.review.done
                    : review.queue.progress.failed
                      ? null
                      : t.statusScanning,
      progressText: t.review.progress(
        number.format(review.queue.progress.processed),
        number.format(review.queue.progress.total),
      ),
      failures: review.queue.progress.failureItems.map(({ path, reason }) => ({
        path,
        label: t.review.failureItem(path.split('/').at(-1) ?? ''),
        message:
          reason === 'invalidResponse'
            ? t.review.invalidResponse
            : reason === 'nano'
              ? t.review.nanoError
              : reason === 'cloud'
                ? t.review.cloudError
                : reason === 'reviewContext'
                  ? t.review.contextError
                  : reason === 'nanoUnavailable'
                    ? t.review.localUnavailable
                    : t.nano.photosFailureReasons[reason],
      })),
    },
    photoCopy,
    audioCopy,
    photos: {
      ...mediaQueueSettings(photoQueue, settings.enabled, allowCloud, nanoImage, number, photoCopy),
      cloud: {
        allowed: allowCloud,
        disabled: !settings.enabled || localOnly,
        description: localOnly ? t.nano.photosLocalOnly : t.nano.photosCloudDescription,
        toggle: (value: boolean) => {
          if (!localOnly) ai.update({ photoCloudFallback: value });
        },
      },
    },
    audio: {
      ...mediaQueueSettings(
        audioQueue,
        settings.enabled,
        allowAudioCloud,
        nanoAudio,
        number,
        audioCopy,
      ),
      cloud: {
        allowed: allowAudioCloud,
        disabled: !settings.enabled || localOnly,
        description: localOnly ? t.audio.localOnly : t.audio.cloudDescription,
        toggle: (value: boolean) => {
          if (!localOnly) ai.update({ audioCloudFallback: value });
        },
      },
    },
    available: ai.available,
    enabled: settings.enabled,
    setEnabled: (value: boolean) => {
      ai.update({ enabled: value });
    },
    embeddingsOn: settings.onDeviceEmbeddings,
    embeddingsDisabled: !settings.enabled,
    embeddingsDescription: t.embeddingsDescription(megabytes),
    setEmbeddings: (value: boolean) => {
      if (value && !ai.modelConsent) {
        if (!window.confirm(t.confirmDownload(megabytes))) return;
        ai.setModelConsent(true);
      }
      ai.update({ onDeviceEmbeddings: value });
    },
    /** Ligada na conta, mas este aparelho ainda não aceitou baixar o modelo. */
    needsDownload: embeddingsOn && !ai.modelConsent,
    downloadNeededText: t.downloadNeeded(megabytes),
    downloadLabel: t.downloadModel(megabytes),
    download: () => {
      if (window.confirm(t.confirmDownload(megabytes))) ai.setModelConsent(true);
    },
    modelLine,
    modelProgress:
      embeddings.active && model.status === 'loading' && model.total > 0
        ? { value: model.loaded, max: model.total }
        : null,
    provider: settings.textProvider,
    providerOptions,
    setProvider: (value: string) => {
      if (isAiTextProvider(value)) ai.update({ textProvider: value });
    },
    queue: {
      visible: embeddingsOn,
      value: status.indexed,
      max: status.total,
      progressText: t.queueProgress(number.format(status.indexed), number.format(status.total)),
      statusLine,
      canControl: embeddings.active,
      paused: embeddings.paused,
      toggle: () => {
        if (embeddings.paused) embeddings.resume();
        else embeddings.pause();
      },
      toggleLabel: embeddings.paused ? t.resume : t.pause,
      reindexDisabled: !embeddings.active || embeddings.paused,
      reindex: () => {
        if (window.confirm(t.confirmReindex)) embeddings.reindexAll();
      },
    },
    usage: {
      title: t.usageTitle(monthLabel),
      loading: freshUsage === null,
      failed: freshUsage?.status === 'error',
      lines: usageLines,
      empty: freshUsage?.status === 'ready' && usageLines.length === 0,
    },
  };
}
