import { deleteApp, initializeApp } from 'firebase/app';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import {
  downloadNano,
  generateWithNano,
  nanoNoticeKind,
  nanoStatus,
  promptNanoMedia,
} from './nanoModel';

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

it('uses the same image and language configuration for availability and session creation, passing the Blob directly', async () => {
  const image = new Blob();
  const availability = vi.fn().mockResolvedValue('available');
  const destroy = vi.fn();
  const prompt = vi.fn().mockResolvedValue('hello');
  const create = vi.fn().mockResolvedValue({ prompt, destroy });
  vi.stubGlobal('isSecureContext', true);
  vi.stubGlobal('LanguageModel', { availability, create });
  const signal = new AbortController().signal;
  await expect(promptNanoMedia({ type: 'image', value: image }, 'Describe', signal)).resolves.toBe(
    'hello',
  );
  const options = {
    expectedInputs: [{ type: 'text', languages: ['en'] }, { type: 'image' }],
    expectedOutputs: [{ type: 'text', languages: ['en'] }],
  };
  expect(availability).toHaveBeenCalledWith(options);
  expect(create).toHaveBeenCalledWith({ ...options, signal });
  expect(prompt).toHaveBeenCalledWith(
    [
      {
        role: 'user',
        content: [
          { type: 'text', value: 'Describe' },
          { type: 'image', value: image },
        ],
      },
    ],
    { signal },
  );
  expect(destroy).toHaveBeenCalledOnce();
});

it('reports an oversized prompt without generation and destroys the session', async () => {
  vi.stubGlobal('isSecureContext', true);
  const prompt = vi.fn();
  const destroy = vi.fn();
  vi.stubGlobal('LanguageModel', {
    availability: vi.fn().mockResolvedValue('available'),
    create: vi
      .fn()
      .mockResolvedValue({
        prompt,
        destroy,
        measureContextUsage: vi.fn().mockResolvedValue(2000),
        contextWindow: 2048,
        contextUsage: 50,
      }),
  });
  await expect(
    promptNanoMedia({ type: 'image', value: new Blob() }, 'Describe', new AbortController().signal),
  ).rejects.toMatchObject({ name: 'QuotaExceededError' });
  expect(prompt).not.toHaveBeenCalled();
  expect(destroy).toHaveBeenCalledOnce();
});
