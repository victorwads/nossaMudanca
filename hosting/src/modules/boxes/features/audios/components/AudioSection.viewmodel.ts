import { useCallback, useEffect, useRef, useState } from 'react';
import { mediaSourceLabel } from '../../packing/models/mediaSourceLabel';
import { useCurrentMove, useMoves } from '@/modules/moves';
import { useTranslation } from '@/shared/i18n';
import { useMediaUrls } from '@/shared/media/useMediaUrls';
import {
  useUploadActions,
  useUploadEntries,
  useUploadQueue,
} from '../../uploads/context/uploadQueueContext';
import { useAudioRepository } from '../context/audioRepositoryContext';
import { MAX_AUDIO_BYTES, formatDuration, isLongEnough, type BoxAudio } from '../models/audio';
import {
  RecorderStartFailure,
  createAudioRecorder,
  type ActiveRecording,
} from '../services/audioRecorder';

type Load = { status: 'loading' } | { status: 'ready'; audios: BoxAudio[] } | { status: 'error' };
type Phase = 'idle' | 'starting' | 'recording';
/** `retry`: mostra o botão "Tentar de novo" (abrir o microfone). */
type Feedback = { tone: 'error' | 'info'; text: string; retry?: boolean } | null;

const NO_MEDIA: BoxAudio[] = [];

export interface AudioSectionOptions {
  boxCode: string;
  /** Avisa o total de áudios (para atualizar o contador da caixa). */
  onCountChange?: (count: number) => void;
  /** Caixa fechada: não grava áudios novos (os existentes continuam na lista). */
  locked?: boolean;
  /** Reabre a caixa fechada (ação do aviso); sem ela o aviso só informa. */
  onReopen?: () => void;
}

const TICK_MS = 100;

/** Gravação "segure para gravar" com envio imediato, e a lista de áudios da caixa. */
export function useAudioSectionViewModel({
  boxCode,
  onCountChange,
  locked = false,
}: AudioSectionOptions) {
  const { scoped: t } = useTranslation((translation) => translation.boxes.audios);
  const sourceLabels = {
    manual: t.sourceManual,
    device: t.sourceDevice,
    cloud: t.sourceCloud,
    mcp: t.sourceMcp,
  };
  const repository = useAudioRepository();
  const queue = useUploadQueue();
  const entries = useUploadEntries();
  const uploads = useUploadActions();
  const move = useCurrentMove();
  const { userId } = useMoves();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [phase, setPhase] = useState<Phase>('idle');
  const [meter, setMeter] = useState({ elapsedMs: 0, level: 0 });
  const [feedback, setFeedback] = useState<Feedback>(null);
  const active = useRef<ActiveRecording | null>(null);
  /** Pressão atual do botão; `released` marca que soltou antes do microfone abrir. */
  const press = useRef<{ released: boolean } | null>(null);
  const countChanged = useRef(onCountChange);
  /** Mantém o microfone aberto alguns segundos entre gravações. */
  const [recorder] = useState(createAudioRecorder);

  useEffect(() => {
    countChanged.current = onCountChange;
  }, [onCountChange]);

  const fetchAudios = useCallback(
    () =>
      repository
        ?.list(boxCode)
        .then((audios) => {
          setLoad({ status: 'ready', audios });
        })
        .catch(() => {
          setLoad({ status: 'error' });
        }),
    [repository, boxCode],
  );

  useEffect(() => {
    void fetchAudios();
  }, [fetchAudios]);

  // Áudio da fila chegou ao Firestore (mesmo com esta tela fechada no meio): recarrega a lista.
  const moveId = move.id;
  useEffect(
    () =>
      queue?.onCompleted((job) => {
        if (job.kind !== 'audio' || job.moveId !== moveId || job.boxCode !== boxCode) return;
        void fetchAudios();
      }),
    [queue, fetchAudios, moveId, boxCode],
  );

  const audios = load.status === 'ready' ? load.audios : NO_MEDIA;
  const mediaUrls = useMediaUrls(audios, repository);
  const ready = load.status === 'ready';
  useEffect(() => {
    if (ready) countChanged.current?.(audios.length);
  }, [ready, audios.length]);

  useEffect(() => {
    if (phase !== 'recording') return;
    const timer = window.setInterval(() => {
      const recording = active.current;
      if (recording) setMeter({ elapsedMs: recording.elapsedMs(), level: recording.level() });
    }, TICK_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [phase]);

  // Sair da tela no meio de uma gravação descarta o áudio e libera o microfone.
  useEffect(
    () => () => {
      active.current?.cancel();
      active.current = null;
      if (press.current) press.current.released = true;
      recorder.release();
    },
    [recorder],
  );

  const startError = (error: unknown): Feedback => {
    const reason = error instanceof RecorderStartFailure ? error.reason : 'unavailable';
    const text = {
      denied: t.permissionDenied,
      unsupported: t.unsupported,
      unavailable: t.noMicrophone,
      busy: t.micBusy,
      timeout: t.micTimeout,
    }[reason];
    return { tone: 'error', text, retry: reason !== 'unsupported' };
  };

  async function start() {
    if (!repository || press.current || locked) return;
    const current = { released: false };
    press.current = current;
    setFeedback(null);
    setMeter({ elapsedMs: 0, level: 0 });
    setPhase('starting');
    let recording: ActiveRecording;
    try {
      recording = await recorder.start();
    } catch (error) {
      if (press.current === current) press.current = null;
      setPhase('idle');
      setFeedback(startError(error));
      return;
    }
    if (current.released) {
      // Soltou antes do microfone abrir (ex.: no pedido de permissão): nada gravado,
      // mas o microfone fica aberto e a próxima gravação começa na hora.
      recording.cancel();
      if (press.current === current) press.current = null;
      setPhase('idle');
      setFeedback({ tone: 'info', text: t.micReady });
      return;
    }
    active.current = recording;
    setPhase('recording');
  }

  /** Soltou o botão: o áudio entra na fila global na hora (salvo no aparelho). */
  async function upload(recording: ActiveRecording) {
    if (!queue || !userId) return;
    const result = await recording.stop();
    if (!isLongEnough(result.durationMs)) {
      setFeedback({ tone: 'info', text: t.tooShort });
      return;
    }
    if (result.blob.size > MAX_AUDIO_BYTES) {
      setFeedback({ tone: 'error', text: t.tooLarge });
      return;
    }
    try {
      await queue.enqueue({
        kind: 'audio',
        moveId,
        boxCode,
        blob: result.blob,
        contentType: result.contentType,
        durationMs: result.durationMs,
        uploadedBy: userId,
      });
    } catch {
      setFeedback({ tone: 'error', text: t.uploadError });
    }
  }

  function stop() {
    const current = press.current;
    if (!current) return;
    current.released = true;
    const recording = active.current;
    if (!recording) {
      // Ainda abrindo o microfone: libera o botão já; start() descarta o que vier.
      press.current = null;
      setPhase('idle');
      return;
    }
    active.current = null;
    press.current = null;
    setPhase('idle');
    setMeter({ elapsedMs: 0, level: 0 });
    void upload(recording);
  }

  async function retry() {
    setFeedback(null);
    setPhase('starting');
    try {
      await recorder.prepare();
      setFeedback({ tone: 'info', text: t.micReady });
    } catch (error) {
      setFeedback(startError(error));
    } finally {
      setPhase((current) => (current === 'starting' ? 'idle' : current));
    }
  }

  async function clearTranscript(audio: BoxAudio) {
    if (!repository) return;
    try {
      await repository.clearTranscript(boxCode, audio.id);
      setLoad((current) =>
        current.status === 'ready'
          ? {
              ...current,
              audios: current.audios.map((item) =>
                item.id === audio.id
                  ? { ...item, transcript: null, transcribedBy: null, transcribedSource: null }
                  : item,
              ),
            }
          : current,
      );
      setFeedback({ tone: 'info', text: t.transcriptCleared });
    } catch {
      setFeedback({ tone: 'error', text: t.clearTranscriptError });
    }
  }

  async function remove(audio: BoxAudio) {
    if (!repository || !window.confirm(t.confirmRemove)) return;
    try {
      await repository.remove(boxCode, audio);
      setLoad((state) =>
        state.status === 'ready'
          ? { status: 'ready', audios: state.audios.filter((item) => item.id !== audio.id) }
          : state,
      );
    } catch {
      setFeedback({ tone: 'error', text: t.removeError });
    }
  }

  const pending = entries
    .filter(
      (entry) =>
        entry.job.kind === 'audio' && entry.job.moveId === moveId && entry.job.boxCode === boxCode,
    )
    .reverse();

  const author = (uid: string) => {
    if (uid === userId) return t.you;
    const name = move.memberProfiles[uid]?.name.trim();
    return name !== undefined && name !== '' ? name : t.unknownAuthor;
  };

  return {
    t,
    available: repository !== null && queue !== null,
    locked,
    status: load.status,
    count: audios.length + pending.length,
    recording: phase === 'recording',
    starting: phase === 'starting',
    hint: phase === 'starting' ? t.starting : t.holdHint,
    elapsed: formatDuration(meter.elapsedMs),
    level: meter.level,
    feedback,
    retryLabel: uploads.t.retry,
    discardLabel: uploads.t.discard,
    /** Áudios ainda na fila: no topo, mais recentes primeiro. */
    pending: pending.map((entry) => {
      const date = new Date(entry.job.createdAt);
      return {
        id: entry.job.id,
        title: t.clipTitle(date),
        meta: t.clipMeta(formatDuration(entry.job.durationMs ?? 0), t.you),
        src: entry.previewUrl,
        playerLabel: t.player(date),
        status: uploads.status(entry),
        canRetry: uploads.canRetry(entry),
        retry: () => {
          uploads.retry(entry);
        },
        discard: () => {
          uploads.discard(entry);
        },
      };
    }),
    start: () => void start(),
    stop,
    retry: () => void retry(),
    clips: audios.map((audio) => {
      const date = new Date(audio.createdAt);
      return {
        id: audio.id,
        title: t.clipTitle(date),
        meta: t.clipMeta(formatDuration(audio.durationMs), author(audio.uploadedBy)),
        src: mediaUrls?.[audio.id] ?? null,
        playerLabel: t.player(date),
        transcript: audio.transcript,
        transcriptSource: mediaSourceLabel(
          audio.transcribedSource,
          audio.transcribedBy,
          sourceLabels,
        ),
        clearTranscript: audio.transcript !== null ? () => void clearTranscript(audio) : null,
        remove: () => void remove(audio),
      };
    }),
  };
}
