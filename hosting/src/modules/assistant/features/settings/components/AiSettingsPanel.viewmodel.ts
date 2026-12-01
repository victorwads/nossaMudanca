import { useEffect, useMemo, useState } from 'react';
import type { SelectOption } from '@design/forms';
import { getFirebase } from '@/shared/config/firebase';
import { formatMegabytes } from '@/shared/format/bytes';
import { useTranslation } from '@/shared/i18n';
import { useNanoStatus } from '../../nano/hooks/useNanoStatus';
import { downloadNano, nanoNoticeKind } from '../../nano/services/nanoModel';
import { usePhotoQueue } from '../../photo-queue/hooks/usePhotoQueue';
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
  const ai = useAiSettings();
  const embeddings = useEmbeddings();
  const { settings } = ai;
  const nanoText = useNanoStatus('text');
  const nanoImage = useNanoStatus('image');
  const localOnly = settings.textProvider === 'gemini-nano-local';
  const allowCloud = settings.photoCloudFallback && !localOnly;
  const photoQueue = usePhotoQueue(
    ai.uid,
    settings.enabled,
    allowCloud,
    nanoImage?.state === 'available',
    current.locale,
  );
  const [download, setDownload] = useState<number | 'error' | null>(null);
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
    'google-vertex': t.providerVertex,
    'gemini-nano-local': t.providerNano,
    local: t.providerLocal,
  };
  /** Provedores que só aparecem no consumo (não são opção de preferência). */
  const usageLabels: Record<string, string> = {
    ...providerLabels,
    'google-ai-logic': t.providerAiStudio,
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
              number.format(usageTokens(entry)),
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

  const downloadMode =
    nanoImage?.state === 'downloadable' || nanoImage?.state === 'downloading' ? 'image' : 'text';
  const chosen = downloadMode === 'image' ? nanoImage : nanoText;
  const downloading = typeof download === 'number';
  let nanoLine = t.nano.checking;
  if (downloading) nanoLine = t.nano.downloadPercent(number.format(Math.round(download * 100)));
  else if (nanoText?.state === 'available' && nanoImage?.state === 'available')
    nanoLine = t.nano.ready;
  else if (chosen?.state === 'downloading') nanoLine = t.nano.downloading;
  else if (chosen?.state === 'downloadable') nanoLine = t.nano.downloadable;
  else if (nanoText?.state === 'available') nanoLine = t.nano.chatOnly;
  else if (nanoImage?.state === 'available') nanoLine = t.nano.imageOnly;
  else if (chosen?.state === 'unavailable') nanoLine = t.nano.unavailable[chosen.reason];

  const photoProgress = photoQueue.progress;
  const imageReady = nanoImage?.state === 'available';
  const photoStatus = !photoQueue.hasMove
    ? t.nano.photosNoMove
    : !settings.enabled
      ? t.nano.photosOff
      : photoQueue.paused
        ? t.statusPaused
        : !imageReady && !allowCloud
          ? nanoImage
            ? t.nano.photosLocalWaiting
            : t.nano.checking
          : photoProgress?.phase === 'processing'
            ? t.nano.photosProcessing
            : photoProgress?.phase === 'scanError'
              ? t.nano.photosScanError
              : photoProgress?.phase === 'done'
                ? photoProgress.failed > 0
                  ? null
                  : t.nano.photosDone
                : t.statusScanning;
  return {
    t,
    nano: {
      line: nanoLine,
      notice: nanoNoticeKind(nanoText, nanoImage),
      progress: downloading ? Math.round(download * 100) : null,
      canDownload:
        settings.enabled &&
        !downloading &&
        (chosen?.state === 'downloadable' || chosen?.state === 'downloading'),
      error: download === 'error' && chosen?.state !== 'available',
      download: () => {
        setDownload(0);
        void downloadNano(downloadMode, (value) =>
          setDownload(Math.max(0, Math.min(1, value))),
        ).then(
          () => setDownload(null),
          () => setDownload('error'),
        );
      },
    },
    photos: {
      statusLine: photoStatus,
      cloud: {
        allowed: allowCloud,
        disabled: !settings.enabled || localOnly,
        description: localOnly ? t.nano.photosLocalOnly : t.nano.photosCloudDescription,
        toggle: (value: boolean) => {
          if (!localOnly) ai.update({ photoCloudFallback: value });
        },
      },
      failures: photoProgress?.failed
        ? {
            summary: t.nano.photosFailed(photoProgress.failed),
            reasons: Object.entries(t.nano.photosFailureReasons).flatMap(([reason, label]) => {
              const count = photoProgress.reasons[reason as keyof typeof photoProgress.reasons];
              return count ? [t.nano.photosFailureLine(count, label)] : [];
            }),
            items: photoProgress.failureItems.flatMap(({ path, reason, detail }) => {
              const segments = path.split('/');
              const boxCode = segments[3];
              const photoId = segments.at(-1);
              if (!boxCode || !photoId) return [];
              return [
                {
                  key: path,
                  label: t.nano.photosFailurePhoto(boxCode, photoId.slice(-6)),
                  reason: [t.nano.photosFailureReasons[reason], detail].filter(Boolean).join(' · '),
                },
              ];
            }),
            retry: photoProgress.exhausted ? t.nano.photosExhausted(photoProgress.exhausted) : null,
            autoRetry:
              photoProgress.retryAt !== null && !photoQueue.paused && (imageReady || allowCloud),
          }
        : null,
      canRetry:
        !photoQueue.paused &&
        photoQueue.canControl &&
        (!photoProgress ||
          photoProgress.phase === 'scanError' ||
          (photoProgress.phase === 'done' && (photoProgress.failed > 0 || !imageReady))),
      retryNow: photoQueue.retryNow,
      value: photoProgress?.processed ?? 0,
      max: photoProgress?.total ?? 0,
      progressText: t.nano.photosProgress(
        number.format(photoProgress?.processed ?? 0),
        number.format(photoProgress?.total ?? 0),
      ),
      canControl: photoQueue.canControl,
      toggle: photoQueue.toggle,
      toggleLabel: photoQueue.paused ? t.resume : t.pause,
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
