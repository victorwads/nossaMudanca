import { useCallback, useEffect, useRef, useState } from 'react';
import { useCurrentMove, useMoves } from '@/modules/moves';
import { useTranslation } from '@/shared/i18n';
import { useAudioRepository } from '../context/audioRepositoryContext';
import { formatDuration, isLongEnough, type BoxAudio } from '../models/audio';
import { AudioUploadFailure } from '../services/audioRepository';
import {
  RecorderStartFailure,
  startRecording,
  type ActiveRecording,
} from '../services/audioRecorder';

type Load = { status: 'loading' } | { status: 'ready'; audios: BoxAudio[] } | { status: 'error' };
type Phase = 'idle' | 'starting' | 'recording';
type Feedback = { tone: 'error' | 'info'; text: string } | null;

export interface AudioSectionOptions {
  boxCode: string;
  /** Avisa o total de áudios (para atualizar o contador da caixa). */
  onCountChange?: (count: number) => void;
}

const TICK_MS = 100;

/** Gravação "segure para gravar" com envio imediato, e a lista de áudios da caixa. */
export function useAudioSectionViewModel({ boxCode, onCountChange }: AudioSectionOptions) {
  const { scoped: t } = useTranslation((translation) => translation.boxes.audios);
  const repository = useAudioRepository();
  const move = useCurrentMove();
  const { userId } = useMoves();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const [phase, setPhase] = useState<Phase>('idle');
  const [meter, setMeter] = useState({ elapsedMs: 0, level: 0 });
  const [uploading, setUploading] = useState(0);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const active = useRef<ActiveRecording | null>(null);
  /** Pressão atual do botão; `released` marca que soltou antes do microfone abrir. */
  const press = useRef<{ released: boolean } | null>(null);
  const countChanged = useRef(onCountChange);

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

  const audios = load.status === 'ready' ? load.audios : [];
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
    },
    [],
  );

  const startError = (error: unknown) => {
    const reason = error instanceof RecorderStartFailure ? error.reason : 'unavailable';
    if (reason === 'denied') return t.permissionDenied;
    if (reason === 'unsupported') return t.unsupported;
    return t.noMicrophone;
  };

  async function start() {
    if (!repository || press.current) return;
    const current = { released: false };
    press.current = current;
    setFeedback(null);
    setMeter({ elapsedMs: 0, level: 0 });
    setPhase('starting');
    let recording: ActiveRecording;
    try {
      recording = await startRecording();
    } catch (error) {
      press.current = null;
      setPhase('idle');
      setFeedback({ tone: 'error', text: startError(error) });
      return;
    }
    if (current.released) {
      // Soltou antes do microfone abrir (ex.: no pedido de permissão): nada gravado.
      recording.cancel();
      press.current = null;
      setPhase('idle');
      setFeedback({ tone: 'info', text: t.tooShort });
      return;
    }
    active.current = recording;
    setPhase('recording');
  }

  async function upload(recording: ActiveRecording) {
    if (!repository) return;
    const result = await recording.stop();
    if (!isLongEnough(result.durationMs)) {
      setFeedback({ tone: 'info', text: t.tooShort });
      return;
    }
    setUploading((count) => count + 1);
    try {
      const audio = await repository.add(boxCode, result);
      setLoad((state) => ({
        status: 'ready',
        audios: [audio, ...(state.status === 'ready' ? state.audios : [])],
      }));
      setFeedback({ tone: 'info', text: t.uploaded });
    } catch (error) {
      const tooLarge = error instanceof AudioUploadFailure && error.reason === 'tooLarge';
      setFeedback({ tone: 'error', text: tooLarge ? t.tooLarge : t.uploadError });
    } finally {
      setUploading((count) => count - 1);
    }
  }

  function stop() {
    const current = press.current;
    if (!current) return;
    current.released = true;
    const recording = active.current;
    if (!recording) return; // ainda abrindo o microfone: start() descarta
    active.current = null;
    press.current = null;
    setPhase('idle');
    setMeter({ elapsedMs: 0, level: 0 });
    void upload(recording);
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

  const author = (uid: string) => {
    if (uid === userId) return t.you;
    const name = move.memberProfiles[uid]?.name.trim();
    return name !== undefined && name !== '' ? name : t.unknownAuthor;
  };

  return {
    t,
    available: repository !== null,
    status: load.status,
    count: audios.length,
    recording: phase === 'recording',
    starting: phase === 'starting',
    hint: phase === 'starting' ? t.starting : t.holdHint,
    elapsed: formatDuration(meter.elapsedMs),
    level: meter.level,
    uploading: uploading > 0,
    feedback,
    start: () => void start(),
    stop,
    clips: audios.map((audio) => {
      const date = new Date(audio.createdAt);
      return {
        id: audio.id,
        title: t.clipTitle(date),
        meta: t.clipMeta(formatDuration(audio.durationMs), author(audio.uploadedBy)),
        src: audio.url,
        playerLabel: t.player(date),
        transcript: audio.transcript,
        remove: () => void remove(audio),
      };
    }),
  };
}
