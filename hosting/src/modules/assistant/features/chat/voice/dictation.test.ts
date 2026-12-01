import { afterEach, describe, expect, it, vi } from 'vitest';
import { createDictation, recognitionConstructor, type BrowserRecognition } from './dictation';

class Recognition implements BrowserRecognition {
  static last: Recognition;
  lang = '';
  continuous = false;
  interimResults = false;
  onresult: BrowserRecognition['onresult'] = null;
  onerror: BrowserRecognition['onerror'] = null;
  onend: BrowserRecognition['onend'] = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();

  constructor() {
    Recognition.last = this;
  }

  result(text: string, isFinal = true) {
    this.onresult?.({ results: [{ 0: { transcript: text }, isFinal }] });
  }
}

describe('push to talk', () => {
  function setup() {
    vi.useFakeTimers();
    const changed = vi.fn();
    const send = vi.fn();
    const dictation = createDictation(Recognition, 'pt-BR', changed);
    dictation.start();
    return { dictation, api: Recognition.last, changed, send };
  }

  afterEach(() => vi.useRealTimers());

  it('detects the Safari prefix and unsupported browsers', () => {
    const browser = {} as Window;
    expect(recognitionConstructor(browser)).toBeNull();
    expect(
      recognitionConstructor(Object.assign(browser, { webkitSpeechRecognition: Recognition })),
    ).toBe(Recognition);
    class NativeRecognition extends Recognition {}
    expect(
      recognitionConstructor(Object.assign(browser, { SpeechRecognition: NativeRecognition })),
    ).toBe(NativeRecognition);
  });

  it('shows live results, waits for release and sends the final transcript once', () => {
    const { dictation, api, changed, send } = setup();
    expect(api.lang).toBe('pt-BR');
    expect(api.interimResults).toBe(true);
    expect(api.start).toHaveBeenCalledOnce();
    api.result('Onde está', false);
    expect(changed).toHaveBeenLastCalledWith({ phase: 'recording', partial: 'Onde está' });
    vi.advanceTimersByTime(450);
    expect(send).not.toHaveBeenCalled();
    dictation.release(send);
    expect(api.stop).toHaveBeenCalledOnce();
    expect(send).not.toHaveBeenCalled();
    api.result('Onde está o cabo?');
    api.onend?.();
    vi.advanceTimersByTime(4_000);
    expect(send).toHaveBeenCalledExactlyOnceWith('Onde está o cabo?');
  });

  it('accepts a final result from a recognizer that ends before release', () => {
    const { dictation, api, send } = setup();
    api.result('Caixa Azul');
    api.onend?.();
    vi.advanceTimersByTime(500);
    expect(send).not.toHaveBeenCalled();
    dictation.release(send);
    expect(send).toHaveBeenCalledExactlyOnceWith('Caixa Azul');
  });

  it('aborts a short tap and shows the hold hint', () => {
    const { dictation, api, changed, send } = setup();
    api.result('Not enough time');
    vi.advanceTimersByTime(100);
    dictation.release(send);
    expect(api.abort).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenLastCalledWith({ phase: 'idle', notice: 'holdHint' });
    expect(send).not.toHaveBeenCalled();
  });

  it('cannot send after dragging away, even with stale callbacks', () => {
    const { dictation, api, changed, send } = setup();
    const lateEnd = api.onend;
    api.result('Do not send');
    vi.advanceTimersByTime(500);
    dictation.cancel();
    dictation.release(send);
    lateEnd?.();
    expect(api.abort).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenLastCalledWith({ phase: 'idle', notice: 'cancelled' });
    expect(send).not.toHaveBeenCalled();
  });

  it('reports permission denial without sending', () => {
    const { dictation, api, changed, send } = setup();
    api.onerror?.({ error: 'not-allowed' });
    dictation.release(send);
    expect(changed).toHaveBeenLastCalledWith({ phase: 'idle', notice: 'permissionDenied' });
    expect(send).not.toHaveBeenCalled();
  });

  it('does not submit an unconfirmed interim transcript when the engine stalls', () => {
    const { dictation, api, changed, send } = setup();
    api.result('maybe', false);
    vi.advanceTimersByTime(450);
    dictation.release(send);
    vi.advanceTimersByTime(4_000);
    expect(changed).toHaveBeenLastCalledWith({ phase: 'idle', notice: 'noSpeech' });
    expect(send).not.toHaveBeenCalled();
  });
});
