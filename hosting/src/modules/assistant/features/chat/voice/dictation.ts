// The unprefixed and Safari APIs share this subset (not in TypeScript’s lib.dom).
interface RecognitionResult {
  isFinal: boolean;
  0?: { transcript: string };
}

export interface BrowserRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

export type RecognitionConstructor = new () => BrowserRecognition;
interface RecognitionWindow {
  SpeechRecognition?: RecognitionConstructor;
  webkitSpeechRecognition?: RecognitionConstructor;
}

export function recognitionConstructor(browser: Window & RecognitionWindow) {
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition ?? null;
}

export type DictationNotice =
  | 'holdHint'
  | 'permissionDenied'
  | 'microphoneMissing'
  | 'noSpeech'
  | 'dictationFailed'
  | 'cancelled';

export type DictationState =
  | { phase: 'idle'; notice?: DictationNotice }
  | { phase: 'recording' | 'processing'; partial: string };

export const idleDictation: DictationState = { phase: 'idle' };
const HOLD_MS = 300;
const FINAL_RESULT_TIMEOUT_MS = 4_000;

interface Hold {
  recognition: BrowserRecognition;
  startedAt: number;
  ended: boolean;
  final: string;
  partial: string;
  send?: (text: string) => void;
  timeout?: ReturnType<typeof setTimeout>;
}

/** Only release can submit; cancellations and late events from earlier holds cannot. */
export function createDictation(
  Recognition: RecognitionConstructor | null,
  locale: string,
  onState: (state: DictationState) => void,
) {
  let hold: Hold | null = null;

  function clear(notice?: DictationNotice) {
    const current = hold;
    hold = null;
    if (current) {
      clearTimeout(current.timeout);
      const api = current.recognition;
      api.onresult = null;
      api.onerror = null;
      api.onend = null;
      if (!current.ended) {
        try {
          api.abort();
        } catch {
          // Safari can throw if recognition has already ended.
        }
      }
    }
    onState(notice ? { phase: 'idle', notice } : idleDictation);
  }

  function finish(current: Hold) {
    if (hold !== current || !current.send) return;
    const text = current.final;
    clear(text ? undefined : 'noSpeech');
    if (text) current.send(text);
  }

  function start() {
    if (!Recognition || hold) return;
    try {
      const api = new Recognition();
      api.lang = locale;
      api.continuous = true;
      api.interimResults = true;
      const current: Hold = {
        recognition: api,
        startedAt: performance.now(),
        ended: false,
        final: '',
        partial: '',
      };
      hold = current;
      api.onresult = ({ results }) => {
        if (hold !== current) return;
        const final: string[] = [];
        const partial: string[] = [];
        for (const result of Array.from(results)) {
          const text = result[0]?.transcript.trim();
          if (!text) continue;
          (result.isFinal ? final : partial).push(text);
        }
        current.final = final.join(' ');
        current.partial = [...final, ...partial].join(' ');
        onState({
          phase: current.send || current.ended ? 'processing' : 'recording',
          partial: current.partial,
        });
      };
      api.onend = () => {
        if (hold !== current) return;
        current.ended = true;
        if (current.send) finish(current);
        else onState({ phase: 'processing', partial: current.partial });
      };
      api.onerror = ({ error }) => {
        if (hold !== current) return;
        if (error === 'not-allowed' || error === 'service-not-allowed') clear('permissionDenied');
        else if (error === 'audio-capture') clear('microphoneMissing');
        else if (error === 'no-speech') {
          current.ended = true;
          if (current.send) finish(current);
          else onState({ phase: 'processing', partial: current.partial });
        } else clear('dictationFailed');
      };
      // Start inside pointer/key down, not in a timer or effect (browser gesture restrictions).
      onState({ phase: 'recording', partial: '' });
      api.start();
    } catch (error) {
      clear(
        error instanceof DOMException &&
          (error.name === 'NotAllowedError' || error.name === 'SecurityError')
          ? 'permissionDenied'
          : 'dictationFailed',
      );
    }
  }

  function release(send: (text: string) => void) {
    const current = hold;
    if (!current || current.send) return;
    if (performance.now() - current.startedAt < HOLD_MS) {
      clear('holdHint');
      return;
    }
    current.send = send;
    if (current.ended) {
      finish(current);
      return;
    }
    onState({ phase: 'processing', partial: current.partial });
    current.timeout = setTimeout(() => finish(current), FINAL_RESULT_TIMEOUT_MS);
    try {
      current.recognition.stop();
    } catch {
      finish(current);
    }
  }

  return {
    supported: Recognition !== null,
    get active() {
      return hold !== null;
    },
    start,
    release,
    hint: () => {
      if (!hold) clear('holdHint');
    },
    cancel: () => {
      if (hold) clear('cancelled');
    },
    reset: () => clear(),
  };
}
