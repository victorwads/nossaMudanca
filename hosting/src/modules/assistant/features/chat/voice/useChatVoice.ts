import { useEffect, useMemo, useRef, useState } from 'react';
import type ChatTranslation from '../i18n/base';
import {
  createDictation,
  idleDictation,
  recognitionConstructor,
  type DictationState,
} from './dictation';
import {
  brazilianVoices,
  createReadAloud,
  readAutoPlay,
  readPreferredVoice,
  writeAutoPlay,
  writePreferredVoice,
} from './readAloud';
import {
  normalizeSpeechRate,
  readSpeechRate,
  speechRateRange,
  writeSpeechRate,
} from './speechRate';
import { speechText } from './speechText';

const storage = () => window.localStorage;

export function useChatVoice(locale: string, scope: string | null, t: ChatTranslation['voice']) {
  const [auto, setAuto] = useState(() => readAutoPlay(storage));
  const autoEnabled = useRef(auto);
  const [dictation, setDictation] = useState<DictationState>(idleDictation);
  const [playing, setPlaying] = useState<string | null>(null);
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const [preferred, setPreferred] = useState(() => readPreferredVoice(storage));
  const [rate, setRate] = useState(() => readSpeechRate(storage));
  const [reader] = useState(() => {
    const api = createReadAloud(
      typeof window !== 'undefined' &&
        typeof window.SpeechSynthesisUtterance === 'function' &&
        'speechSynthesis' in window
        ? window.speechSynthesis
        : null,
      (text) => new SpeechSynthesisUtterance(text),
      setPlaying,
      () => setPlaybackFailed(true),
    );
    api.setPreferred(preferred);
    api.setRate(rate);
    return api;
  });
  const [voices, setVoices] = useState(reader.getVoices);
  useEffect(() => reader.watchVoices(setVoices), [reader]);
  const ptVoices = brazilianVoices(voices);
  const microphone = useMemo(
    () =>
      createDictation(
        typeof window !== 'undefined' && window.isSecureContext
          ? recognitionConstructor(window)
          : null,
        locale,
        setDictation,
      ),
    [locale],
  );
  useEffect(() => {
    function onVisibilityChange() {
      if (document.hidden) microphone.cancel();
    }
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange);
      microphone.reset();
      reader.stop();
    };
  }, [microphone, reader, scope]);

  const sendStarted = useMemo(
    () => () => {
      reader.stop();
      microphone.reset();
      setPlaybackFailed(false);
      if (autoEnabled.current) reader.prime(locale);
    },
    [reader, microphone, locale],
  );

  const speakNewReply = useMemo(
    () => (id: string, text: string) => {
      if (autoEnabled.current && !microphone.active && reader.supported) {
        setPlaybackFailed(false);
        reader.play(id, text, locale);
      }
    },
    [reader, microphone, locale],
  );

  return {
    sendStarted,
    speakNewReply,
    stopReading: reader.stop,
    toggleAuto() {
      const next = !autoEnabled.current;
      autoEnabled.current = next;
      setAuto(next);
      setPlaybackFailed(false);
      writeAutoPlay(storage, next);
      if (next) reader.prime(locale);
      else reader.stop();
    },
    auto,
    readerSupported: reader.supported,
    rate,
    rateText: t.rateValue(rate.toLocaleString(locale)),
    rateRange: speechRateRange,
    changeRate(value: number) {
      const next = normalizeSpeechRate(value);
      reader.setRate(next);
      setRate(next);
      writeSpeechRate(storage, next);
    },
    ptVoices: ptVoices.map(({ voiceURI, name }) => ({ value: voiceURI, label: name })),
    preferredVoice: ptVoices.some(({ voiceURI }) => voiceURI === preferred) ? preferred : '',
    preferredMissing: preferred !== '' && !ptVoices.some(({ voiceURI }) => voiceURI === preferred),
    chooseVoice(uri: string) {
      reader.setPreferred(uri);
      setPreferred(uri);
      writePreferredVoice(storage, uri);
    },
    playing,
    dictating: dictation.phase !== 'idle',
    status: microphone.supported
      ? dictation.phase === 'idle'
        ? dictation.notice && t[dictation.notice]
        : dictation.phase === 'recording'
          ? t.recording
          : t.processing
      : t.dictationUnsupported,
    partial: dictation.phase === 'idle' ? '' : dictation.partial,
    microphoneSupported: microphone.supported,
    playbackNotice: playbackFailed ? t.playbackFailed : undefined,
    startDictation() {
      if (microphone.active) return;
      reader.stop();
      setPlaybackFailed(false);
      microphone.start();
    },
    releaseDictation: microphone.release,
    hintDictation: microphone.hint,
    cancelDictation: microphone.cancel,
    canRead: (id: string, text: string) =>
      playing === id || (reader.supported && !!speechText(text)),
    toggleRead(id: string, text: string) {
      if (microphone.active) return;
      setPlaybackFailed(false);
      reader.toggle(id, text, locale);
    },
  };
}
