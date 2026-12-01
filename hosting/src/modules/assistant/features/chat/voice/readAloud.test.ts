import { describe, expect, it, vi } from 'vitest';
import {
  createReadAloud,
  readAutoPlay,
  readPreferredVoice,
  selectSpeechVoice,
  writeAutoPlay,
  writePreferredVoice,
} from './readAloud';
import { readSpeechRate, writeSpeechRate } from './speechRate';
import { speechText } from './speechText';

const voice = (name: string, lang: string, isDefault = false) => ({
  name,
  lang,
  voiceURI: name,
  localService: true,
  default: isDefault,
});
const google = voice('Google português do Brasil', 'pt-BR');
const system = voice('Luciana', 'pt-BR', true);
const natural = voice('Português (Natural)', 'pt_BR');
const english = voice('Samantha', 'en-US');

function mockSpeech() {
  const engine = Object.assign(new EventTarget(), {
    speak: vi.fn<(utterance: SpeechSynthesisUtterance) => void>(),
    cancel: vi.fn(),
    getVoices: vi.fn(() => [system, google, natural, english]),
  });
  const error = vi.fn();
  const state = vi.fn();
  const reader = createReadAloud(
    engine,
    (text) => ({ text }) as SpeechSynthesisUtterance,
    state,
    error,
  );
  return { engine, reader, state, error };
}

describe('assistant speech synthesis', () => {
  it('starts with opt-in off, saves both preferences, and tolerates restricted storage', () => {
    const settings = new Map<string, string>();
    const storage = () => ({
      getItem: (key: string) => settings.get(key) ?? null,
      setItem: (key: string, value: string) => {
        settings.set(key, value);
      },
    });
    const blocked = () => {
      throw new Error('storage blocked');
    };
    expect(readAutoPlay(storage)).toBe(false);
    expect(readAutoPlay(blocked)).toBe(false);
    writeAutoPlay(storage, true);
    expect(readAutoPlay(storage)).toBe(true);
    writeAutoPlay(storage, false);
    expect(readAutoPlay(storage)).toBe(false);
    writePreferredVoice(storage, system.voiceURI);
    expect(readPreferredVoice(storage)).toBe(system.voiceURI);
    expect(readPreferredVoice(blocked)).toBe('');
    expect(() => writeAutoPlay(blocked, true)).not.toThrow();
  });

  it('restores the rate, clamps stored bounds, and defaults to 1.3 for missing or invalid values', () => {
    let saved: string | null = null;
    const storage = () => ({
      getItem: () => saved,
      setItem: (_key: string, value: string) => {
        saved = value;
      },
    });
    expect(readSpeechRate(storage)).toBe(1.3);
    writeSpeechRate(storage, 2.34);
    expect(readSpeechRate(storage)).toBe(2.3);
    writeSpeechRate(storage, 1);
    expect(readSpeechRate(storage)).toBe(1);
    for (const invalid of ['', 'oops', 'Infinity']) {
      saved = invalid;
      expect(readSpeechRate(storage)).toBe(1.3);
    }
    saved = '12';
    expect(readSpeechRate(storage)).toBe(3);
    saved = '-1';
    expect(readSpeechRate(storage)).toBe(1);
    const blocked = () => {
      throw new Error('storage blocked');
    };
    expect(readSpeechRate(blocked)).toBe(1.3);
    expect(() => writeSpeechRate(blocked, 2)).not.toThrow();
  });

  it('applies the same selected rate to manually read and newly arriving replies', () => {
    const { reader, engine } = mockSpeech();
    reader.play('default', 'Default speed.', 'en-US');
    expect(engine.speak.mock.lastCall?.[0].rate).toBe(1.3);
    reader.setRate(2.7);
    reader.toggle('manual', 'Manual playback.', 'en-US');
    expect(engine.speak.mock.lastCall?.[0].rate).toBe(2.7);
    reader.play('next', 'A new reply.', 'en-US');
    expect(engine.speak.mock.lastCall?.[0].rate).toBe(2.7);
  });

  it('retries an unsupported rate at normal speed only once without overwriting the preference', () => {
    const { reader, engine, error } = mockSpeech();
    reader.setRate(3);
    reader.play('reply', 'Olá.', 'pt-BR');
    const invalid = { error: 'invalid-argument' } as SpeechSynthesisErrorEvent;
    engine.speak.mock.lastCall?.[0].onerror?.(invalid);
    expect(engine.speak.mock.lastCall?.[0]).toMatchObject({ rate: 1, text: 'Olá.' });
    engine.speak.mock.lastCall?.[0].onerror?.(invalid);
    expect(engine.speak).toHaveBeenCalledTimes(2);
    expect(error).toHaveBeenCalledOnce();
    reader.play('another', 'Hello.', 'en-US');
    expect(engine.speak.mock.lastCall?.[0].rate).toBe(3);
  });

  it('prioritizes the selected pt-BR voice or Natural, Google, then system', () => {
    expect(selectSpeechVoice([system, google, natural], 'pt-BR')).toBe(natural);
    expect(selectSpeechVoice([system, google], 'pt-BR')).toBe(google);
    expect(selectSpeechVoice([system], 'pt-BR')).toBe(system);
    expect(selectSpeechVoice([google, natural, system], 'pt-BR', system.voiceURI)).toBe(system);
    expect(selectSpeechVoice([google, english], 'en-US', system.voiceURI)).toBe(english);
  });

  it('updates the list and resolves a fallback if the chosen voice disappears', () => {
    const { engine, reader } = mockSpeech();
    const voicesChanged = vi.fn();
    const unwatch = reader.watchVoices(voicesChanged);
    expect(voicesChanged).toHaveBeenCalledOnce();
    reader.setPreferred(natural.voiceURI);
    engine.getVoices.mockReturnValue([system, google]);
    engine.dispatchEvent(new Event('voiceschanged'));
    expect(voicesChanged).toHaveBeenLastCalledWith([system, google]);
    reader.play('reply', 'Encontrei a caixa.', 'pt-BR');
    expect(engine.speak.mock.calls[0]?.[0].voice).toBe(google);
    unwatch();
    engine.dispatchEvent(new Event('voiceschanged'));
    expect(voicesChanged).toHaveBeenCalledTimes(2);
  });

  it('interrupts an earlier message and resumes no stale chunks on stop', () => {
    const { engine, reader, state } = mockSpeech();
    reader.play('first', 'Primeira frase. Não leia a segunda frase.', 'pt-BR');
    const previous = engine.speak.mock.calls[0]?.[0];
    reader.play('latest', 'A nova mensagem.', 'pt-BR');
    previous?.onend?.(new Event('end') as SpeechSynthesisEvent);
    expect(engine.cancel).toHaveBeenCalledOnce();
    expect(engine.speak).toHaveBeenCalledTimes(2);
    expect(state).toHaveBeenLastCalledWith('latest');
    reader.toggle('latest', 'A nova mensagem.', 'pt-BR');
    expect(engine.cancel).toHaveBeenCalledTimes(2);
    expect(state).toHaveBeenLastCalledWith(null);
  });

  it('narrates prose, not formatting, URLs, code blocks or raw JSON', () => {
    expect(
      speechText(
        '# Achados\n- **Cabo** em [Caixa Azul](/boxes/CX-001).\n```json\n{"tool": "payload"}\n```\n> Guarde _aqui_.',
      ),
    ).toBe('Achados Cabo em Caixa Azul. Guarde aqui.');
    expect(speechText('{"tool": "payload"}')).toBe('');
    expect(speechText('```json\n{}')).toBe('');
    const { engine, reader } = mockSpeech();
    reader.play('structured', '[1,2,3]', 'pt-BR');
    expect(engine.speak).not.toHaveBeenCalled();
  });
});
