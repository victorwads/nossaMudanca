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
import { useAnthropicDevice } from '../../anthropic/hooks/useAnthropicDevice';
import { anthropicModelOf } from '../../anthropic/services/anthropicConfig';
import { useOpenAiDevice } from '../../openai/hooks/useOpenAiDevice';
import { openAiModelOf } from '../../openai/services/openAiDeviceStorage';
import type { MediaEngine } from '../../media-queue/services/mediaEngines';
import { OPENAI_TRANSCRIBE_MODEL } from '../../media-queue/services/openAiMedia';
import { useNanoStatus } from '../../nano/hooks/useNanoStatus';
import { downloadNano, type NanoMode } from '../../nano/services/nanoModel';
import { nanoToolCallingEnabled } from '../../nano/services/nanoTools';
import { useMediaQueues } from '../../background-queues/context/mediaQueuesContext';
import { chatPaths } from '../../chat/paths';
import { mediaQueueSettings } from './mediaQueueSettings.viewmodel';
import { useEmbeddings } from '../../embeddings/context/embeddingsContext';
import { EMBEDDING_MODEL } from '../../embeddings/models/embeddingModel';
import {
  monthUsageRows,
  totalUsage,
  usageMonths,
  usagePeriod,
  type AiUsage,
  type UsageFigures,
} from '../../usage/models/aiUsage';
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
  const { photoQueue, audioQueue, photoPlan, audioPlan, nanoImage, nanoAudio, review } =
    useMediaQueues();
  const openAi = useOpenAiDevice(ai.uid);
  const anthropic = useAnthropicDevice(ai.uid);
  const localOnly = settings.textProvider === 'gemini-nano-local';
  const allowCloud = settings.photoCloudFallback && !localOnly;
  const allowAudioCloud = settings.audioCloudFallback && !localOnly;
  const [download, setDownload] = useState<{ mode: NanoMode; progress: number | 'error' } | null>(
    null,
  );
  const megabytes = EMBEDDING_MODEL.downloadMegabytes;
  const currentPeriod = usagePeriod(new Date());
  const usageKey = ai.uid ?? '';
  const [usage, setUsage] = useState<UsageState | null>(null);
  const [chosenPeriod, setChosenPeriod] = useState<string | null>(null);

  useEffect(() => {
    const firebase = getFirebase();
    if (!firebase || !ai.uid) return;
    return createAiUsageService(firebase.db, ai.uid).subscribe(
      (list) => {
        setUsage({ key: usageKey, status: 'ready', usage: list });
      },
      () => {
        setUsage({ key: usageKey, status: 'error' });
      },
    );
  }, [ai.uid, usageKey]);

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
  const engineLabels: Record<MediaEngine, string> = {
    'gemini-nano-local': t.providerNano,
    openai: `${t.providerOpenAi} · ${openAiModelOf(openAi)}`,
    anthropic: `${t.providerAnthropic} · ${anthropicModelOf(anthropic)}`,
    'google-ai-studio': t.providerAiStudio,
  };
  /** Recordings are transcribed by a dedicated OpenAI model, so the route names that one. */
  const routeLine = (order: readonly MediaEngine[], audio = false) =>
    order.length
      ? t.mediaRoute(
          order
            .map((engine) =>
              audio && engine === 'openai'
                ? `${t.providerOpenAi} · ${OPENAI_TRANSCRIBE_MODEL}`
                : engineLabels[engine],
            )
            .join(' → '),
          order.length,
        )
      : null;
  const providerOptions: SelectOption[] = AI_TEXT_PROVIDERS.map((value) => ({
    value,
    label: providerLabels[value],
  }));

  const freshUsage = usage?.key === usageKey ? usage : null;
  const allUsage = freshUsage?.status === 'ready' ? freshUsage.usage : [];
  const months = usageMonths(allUsage, currentPeriod);
  const period = chosenPeriod && months.includes(chosenPeriod) ? chosenPeriod : currentPeriod;
  const monthLabel = (value: string) => {
    const [year = 0, month = 1] = value.split('-').map(Number);
    return new Intl.DateTimeFormat(current.locale, {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year, month - 1, 1)));
  };
  const usageRows = monthUsageRows(allUsage, period);
  const usageTotals = totalUsage(usageRows);
  const usageCells = (figures: UsageFigures, embedding = false) => {
    const tokens = (value: number) => ({
      text: number.format(value),
      ...(figures.estimated ? { estimated: true } : {}),
    });
    const missing = { text: '—' };
    return [
      { text: number.format(figures.requests) },
      tokens(figures.freshInputTokens),
      embedding ? missing : { text: number.format(figures.cachedInputTokens) },
      figures.outputTokens === null || embedding ? missing : tokens(figures.outputTokens),
      tokens(figures.totalTokens),
    ];
  };
  const usageTable = {
    label: t.usageTable(monthLabel(period)),
    headerLabel: t.usageColumns.provider,
    estimatedLabel: t.usageEstimated,
    columns: [
      { id: 'requests', label: t.usageColumns.requests },
      { id: 'input', label: t.usageColumns.input },
      { id: 'cached', label: t.usageColumns.cached },
      { id: 'output', label: t.usageColumns.output },
      { id: 'total', label: t.usageColumns.total },
    ],
    rows: usageRows.map((row) => ({
      id: `${row.provider}__${row.model}`,
      title: usageLabels[row.provider] ?? row.provider,
      subtitle: row.model,
      cells: usageCells(row, row.embedding),
    })),
    footer: { title: t.usageTotal, cells: usageCells(usageTotals) },
  };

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
    noProvider: t.mediaNoProvider,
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
      downloadMode: download?.mode,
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
        { value: 'anthropic', label: t.providerAnthropic },
      ],
      setProvider: (value: string) => {
        if (
          value === 'chat' ||
          value === 'gemini-nano-local' ||
          value === 'openai' ||
          value === 'anthropic'
        )
          ai.update({ itemReviewProvider: value });
      },
      enabledOnAccount: settings.itemReviewEnabled,
      setEnabled: (value: boolean) => ai.update({ itemReviewEnabled: value }),
      allBoxes: settings.itemReviewAllBoxes,
      setAllBoxes: (value: boolean) => ai.update({ itemReviewAllBoxes: value }),
      showMediaLinks:
        review.enabled &&
        !review.paused &&
        review.ready &&
        review.state.phase === 'idle' &&
        review.state.pending === 0 &&
        review.state.failures.length === 0,
      status: !settings.itemReviewEnabled
        ? t.review.off
        : !review.hasMove
          ? t.review.noMove
          : review.paused
            ? t.statusPaused
            : !review.ready
              ? reviewLocalOnly
                ? t.review.localUnavailable
                : review.selected === 'openai' && !review.hasOpenAiKey
                  ? t.reviewOpenAiMissing
                  : review.selected === 'anthropic' && !review.hasAnthropicKey
                    ? t.reviewAnthropicMissing
                    : t.review.modelBlocked
              : review.state.phase === 'scanError'
                ? t.review.scanError
                : review.state.running.length
                  ? t.review.running(review.state.running.length)
                  : review.state.pending === 0 && !review.state.failures.length
                    ? t.review.done
                    : review.state.failures.length
                      ? null
                      : t.statusScanning,
      progressText: t.review.progress(
        number.format(review.progress.processed),
        number.format(review.progress.total),
      ),
      exhausted: review.state.failures.filter(({ retryAt }) => retryAt === null).length,
      conversationLink: review.state.lastConversationId
        ? chatPaths.conversation(review.state.lastConversationId)
        : null,
      failures: review.state.failures.map(({ code, failure, conversationId }) => ({
        id: code,
        title: t.review.failureItem(code),
        reason: [
          t.review.reasons[failure.code],
          failure.status,
          failure.detail,
          failure.provider ? providerLabels[failure.provider] : undefined,
        ]
          .filter((part) => part !== undefined && part !== '')
          .join(' · '),
        ...(conversationId ? { to: chatPaths.conversation(conversationId) } : {}),
      })),
    },
    photoCopy,
    audioCopy,
    photos: {
      ...mediaQueueSettings(photoQueue, settings.enabled, photoPlan, nanoImage, number, photoCopy),
      route: routeLine(photoPlan.order),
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
      ...mediaQueueSettings(audioQueue, settings.enabled, audioPlan, nanoAudio, number, audioCopy),
      route: routeLine(audioPlan.order, true),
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
    setEmbeddings: (value: boolean) => ai.update({ onDeviceEmbeddings: value }),
    modelLine,
    modelProgress:
      embeddings.active && model.status === 'loading' && model.total > 0
        ? { value: model.loaded, max: model.total }
        : null,
    showNano: settings.textProvider === 'auto' || localOnly,
    showOpenAi: settings.textProvider === 'auto' || settings.textProvider === 'openai',
    showAnthropic: settings.textProvider === 'auto' || settings.textProvider === 'anthropic',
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
      title: t.usageTitle,
      summary:
        freshUsage?.status === 'ready'
          ? t.usageSummary(
              monthLabel(period),
              `${usageTotals.estimated ? '≈ ' : ''}${number.format(usageTotals.totalTokens)}`,
            )
          : undefined,
      loading: freshUsage === null,
      failed: freshUsage?.status === 'error',
      empty: freshUsage?.status === 'ready' && usageRows.length === 0,
      monthValue: period,
      monthOptions: months.map((value) => ({ value, label: monthLabel(value) })),
      setMonth: setChosenPeriod,
      table: usageTable,
      showEstimatedNote: usageTotals.estimated,
      showNoOutputNote: usageRows.some((row) => row.outputTokens === null),
    },
  };
}
