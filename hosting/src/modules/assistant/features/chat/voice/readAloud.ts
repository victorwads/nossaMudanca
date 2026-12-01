import { defaultSpeechRate, normalizeSpeechRate } from './speechRate';
import { speechChunks, speechText } from './speechText';

const AUTO_PLAY_KEY = 'nossa-mudanca:assistant:auto-read';
const PT_VOICE_KEY = 'nossa-mudanca:assistant:voice:pt-BR';

type AutoReadStorage = () => Pick<Storage, 'getItem' | 'setItem'>;

export function readAutoPlay(storage: AutoReadStorage): boolean {
  try {
    return storage().getItem(AUTO_PLAY_KEY) === 'true';
  } catch {
    return false;
  }
}

export function writeAutoPlay(storage: AutoReadStorage, enabled: boolean) {
  try {
    storage().setItem(AUTO_PLAY_KEY, String(enabled));
  } catch {
    // Storage may be unavailable in restricted browser contexts.
  }
}

export function readPreferredVoice(storage: AutoReadStorage) {
  try {
    return storage().getItem(PT_VOICE_KEY) ?? '';
  } catch {
    return '';
  }
}

export function writePreferredVoice(storage: AutoReadStorage, uri: string) {
  try {
    storage().setItem(PT_VOICE_KEY, uri);
  } catch {
    // The choice still works for this session.
  }
}

const normalize = (language: string) => language.replaceAll('_', '-').toLowerCase();

export function brazilianVoices(voices: SpeechSynthesisVoice[]) {
  return voices.filter((voice) => normalize(voice.lang) === 'pt-br');
}

export function selectSpeechVoice(voices: SpeechSynthesisVoice[], locale: string, preferred = '') {
  const target = normalize(locale);
  const base = target.split('-')[0];
  const matches = (voice: SpeechSynthesisVoice) => normalize(voice.lang) === target;
  return (
    (preferred && target === 'pt-br'
      ? voices.find((voice) => matches(voice) && voice.voiceURI === preferred)
      : undefined) ??
    voices.find((voice) => matches(voice) && /\bnatural\b/i.test(voice.name)) ??
    (target === 'pt-br'
      ? voices.find((voice) => matches(voice) && /\bgoogle\b/i.test(voice.name))
      : undefined) ??
    voices.find((voice) => matches(voice) && /\b(neural|premium|enhanced)\b/i.test(voice.name)) ??
    voices.find((voice) => matches(voice) && voice.default) ??
    voices.find(matches) ??
    voices.find((voice) => normalize(voice.lang).split('-')[0] === base) ??
    null
  );
}

export function createReadAloud(
  engine: Pick<
    SpeechSynthesis,
    'speak' | 'cancel' | 'getVoices' | 'addEventListener' | 'removeEventListener'
  > | null,
  makeUtterance: (text: string) => SpeechSynthesisUtterance,
  onPlaying: (id: string | null) => void,
  onError: () => void,
) {
  let current: { id: string; utterance?: SpeechSynthesisUtterance } | null = null;
  let preferred = '';
  let rate = defaultSpeechRate;
  let primed = false;
  let primer: SpeechSynthesisUtterance | null = null;

  function stop() {
    if (!current && !primer) return;
    current = null;
    primer = null;
    engine?.cancel();
    onPlaying(null);
  }

  function play(id: string, markdown: string, locale: string) {
    if (!engine) return;
    const text = speechText(markdown);
    if (!text) return;
    stop();
    const chunks = speechChunks(text, locale);
    const playback: NonNullable<typeof current> = { id };
    current = playback;
    onPlaying(id);
    const fail = () => {
      if (current !== playback) return;
      current = null;
      onPlaying(null);
      onError();
    };
    // The API does not expose per-voice rate bounds. Engines normally clamp internally.
    // If an engine rejects a custom rate, finish this reply at its normal speed.
    let useNormalRate = false;
    function next() {
      if (current !== playback) return;
      const chunk = chunks.shift();
      if (!chunk) {
        current = null;
        onPlaying(null);
        return;
      }
      try {
        const voice = selectSpeechVoice(engine?.getVoices() ?? [], locale, preferred);
        const utterance = makeUtterance(chunk);
        utterance.lang = voice?.lang ?? locale;
        utterance.voice = voice;
        utterance.rate = useNormalRate ? 1 : rate;
        utterance.onend = next;
        utterance.onerror = (event) => {
          if (current !== playback || playback.utterance !== utterance) return;
          if (event.error === 'invalid-argument' && utterance.rate !== 1 && !useNormalRate) {
            useNormalRate = true;
            chunks.unshift(chunk);
            next();
          } else {
            fail();
          }
        };
        playback.utterance = utterance;
        engine?.speak(utterance);
      } catch {
        fail();
      }
    }
    next();
  }

  function prime(locale: string) {
    if (!engine || primed || current) return;
    // Safari can require the first speak() in a user gesture. No response/history is played here.
    try {
      const utterance = makeUtterance('.');
      utterance.lang = locale;
      utterance.volume = 0;
      utterance.onend = () => {
        if (primer === utterance) primer = null;
      };
      utterance.onerror = () => {
        if (primer !== utterance) return;
        primed = false;
        primer = null;
      };
      primer = utterance;
      primed = true;
      engine.speak(utterance);
    } catch {
      primed = false;
      primer = null;
    }
  }

  return {
    supported: engine !== null,
    prime,
    setRate(value: number) {
      rate = normalizeSpeechRate(value);
    },
    setPreferred(uri: string) {
      preferred = uri;
    },
    getVoices: () => engine?.getVoices() ?? [],
    watchVoices(onChange: (voices: SpeechSynthesisVoice[]) => void) {
      const refresh = () => onChange(engine?.getVoices() ?? []);
      engine?.addEventListener('voiceschanged', refresh);
      refresh();
      return () => engine?.removeEventListener('voiceschanged', refresh);
    },
    play,
    stop,
    toggle(id: string, markdown: string, locale: string) {
      if (current?.id === id) stop();
      else play(id, markdown, locale);
    },
  };
}
