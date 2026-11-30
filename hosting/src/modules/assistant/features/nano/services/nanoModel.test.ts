import { deleteApp, initializeApp } from 'firebase/app';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { downloadNano, generateWithNano, nanoNoticeKind, nanoStatus } from './nanoModel';

const app = initializeApp(
  { projectId: 'demo-nano', apiKey: 'demo', appId: '1:123:web:abc' },
  'local-inference-test',
);
afterEach(() => vi.unstubAllGlobals());
afterAll(() => deleteApp(app));

describe('Gemini Nano availability and a mocked Chrome Prompt API', () => {
  it('offers Chrome AI settings only when a modality is unavailable on desktop Chrome', () => {
    const chrome = 'Mozilla/5.0 Chrome/158.0.0.0 Safari/537.36';
    const available = { state: 'available' } as const;
    const unavailable = { state: 'unavailable', reason: 'model' } as const;
    expect(nanoNoticeKind(available, unavailable, chrome)).toBe('chrome-ai-settings');
    expect(nanoNoticeKind({ state: 'unavailable', reason: 'browser' }, null, chrome)).toBe(
      'chrome-ai-settings',
    );
    expect(nanoNoticeKind(available, unavailable, chrome + ' Mobile')).toBe('desktop');
    expect(nanoNoticeKind(available, unavailable, chrome + ' Edg/158')).toBe('desktop');
    expect(nanoNoticeKind(unavailable, available, 'Firefox/150')).toBe('desktop');
    expect(nanoNoticeKind(available, available, chrome)).toBeNull();
    expect(nanoNoticeKind({ state: 'downloadable' }, { state: 'downloading' }, chrome)).toBeNull();
    expect(nanoNoticeKind(null, null, chrome)).toBeNull();
  });

  it('reports missing desktop support and distinct availability by modality', async () => {
    vi.stubGlobal('isSecureContext', true);
    vi.stubGlobal('navigator', { userAgent: 'Mozilla Chrome/158 Mobile' });
    vi.stubGlobal('LanguageModel', undefined);
    expect(await nanoStatus('image')).toEqual({ state: 'unavailable', reason: 'desktop' });
    vi.stubGlobal('LanguageModel', {
      availability: ({ expectedInputs }: { expectedInputs: { type: string }[] }) =>
        Promise.resolve(
          expectedInputs.some((mode) => mode.type === 'image') ? 'unavailable' : 'available',
        ),
    });
    expect(await nanoStatus('text')).toEqual({ state: 'available' });
    expect(await nanoStatus('image')).toEqual({ state: 'unavailable', reason: 'model' });
  });
  it('exposes explicit download progress and fails closed without the browser SDK adapter', async () => {
    vi.stubGlobal('isSecureContext', true);
    const fetch = vi.fn(() => {
      throw new Error('Cloud forbidden');
    });
    vi.stubGlobal('fetch', fetch);
    const destroy = vi.fn();
    const prompt = vi.fn().mockResolvedValue('{"answer":"OK"}');
    const availability = vi.fn().mockResolvedValue('downloadable');
    vi.stubGlobal('LanguageModel', {
      availability,
      create: vi.fn(
        (options: {
          monitor?: (m: {
            addEventListener: (type: string, listener: (e: { loaded: number }) => void) => void;
          }) => void;
        }) => {
          options.monitor?.({ addEventListener: (_type, listener) => listener({ loaded: 0.42 }) });
          return Promise.resolve({ prompt, destroy });
        },
      ),
    });
    await expect(
      generateWithNano(app, 'text', [{ type: 'text', text: 'hi' }], {}, undefined),
    ).rejects.toThrow('not ready');
    const progress = vi.fn();
    await downloadNano('text', progress);
    expect(progress).toHaveBeenCalledWith(0.42);
    expect(destroy).toHaveBeenCalledOnce();
    availability.mockResolvedValue('available');
    await expect(
      generateWithNano(app, 'text', [{ type: 'text', text: 'hi' }], {}, undefined),
    ).rejects.toThrow('Chrome adapter not installed');
    expect(prompt).not.toHaveBeenCalled();
    expect(fetch).not.toHaveBeenCalled();
  });
});
