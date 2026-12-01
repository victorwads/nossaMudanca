import {
  getAI,
  getGenerativeModel,
  InferenceMode,
  InferenceSource,
  type LanguageModelCreateOptions,
  type Part,
} from 'firebase/ai';
import type { FirebaseApp } from 'firebase/app';

export const NANO_PROVIDER = 'gemini-nano-local';
export const NANO_MODEL = 'gemini-nano';
export type NanoMode = 'text' | 'image' | 'audio';
type Availability = 'available' | 'downloadable' | 'downloading' | 'unavailable';
export type NanoStatus =
  | { state: Exclude<Availability, 'unavailable'> }
  | { state: 'unavailable'; reason: 'desktop' | 'secure' | 'browser' | 'model' };

interface MediaPrompt {
  role: 'user';
  content: [
    { type: 'text'; value: string },
    { type: 'image'; value: Blob } | { type: 'audio'; value: AudioBuffer },
  ];
}
interface NativeSession {
  destroy(): void;
  prompt(
    messages: MediaPrompt[],
    options: { signal: AbortSignal; responseConstraint?: object },
  ): Promise<string>;
  measureContextUsage?(
    messages: MediaPrompt[],
    options: { signal: AbortSignal; responseConstraint?: object },
  ): Promise<number>;
  contextWindow?: number;
  contextUsage?: number;
}

interface PromptApi {
  availability(options: LanguageModelCreateOptions): Promise<Availability>;
  create(options: LanguageModelCreateOptions): Promise<NativeSession>;
}

const promptApi = () => (globalThis as { LanguageModel?: PromptApi }).LanguageModel;
const optionsFor = (mode: NanoMode): LanguageModelCreateOptions => ({
  // The instructions are English; pt is not a documented Prompt API language hint.
  expectedInputs: [
    { type: 'text', languages: ['en'] },
    ...(mode === 'text' ? [] : [{ type: mode }]),
  ],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
});

function isDesktopChrome(ua: string): boolean {
  return (
    /Chrome\/\d+/.test(ua) && !/Mobile|Android|Edg\/|OPR\/|Vivaldi\/|SamsungBrowser\//.test(ua)
  );
}

export type NanoNoticeKind = 'desktop' | 'chrome-ai-settings';

export function nanoNoticeKind(
  text: NanoStatus | null,
  image: NanoStatus | null,
  userAgent: string = navigator.userAgent,
): NanoNoticeKind | null {
  const unavailable = [text, image].filter((status) => status?.state === 'unavailable');
  if (unavailable.length === 0) return null;
  return isDesktopChrome(userAgent) &&
    unavailable.some(({ reason }) => reason === 'browser' || reason === 'model')
    ? 'chrome-ai-settings'
    : 'desktop';
}

export async function nanoStatus(mode: NanoMode): Promise<NanoStatus> {
  if (!globalThis.isSecureContext) return { state: 'unavailable', reason: 'secure' };
  const api = promptApi();
  if (!api) {
    return {
      state: 'unavailable',
      reason: isDesktopChrome(navigator.userAgent) ? 'browser' : 'desktop',
    };
  }
  try {
    const state = await api.availability(optionsFor(mode));
    if (state !== 'unavailable') return { state };
  } catch {
    // Unsupported capabilities or browser policy.
  }
  return { state: 'unavailable', reason: 'model' };
}

/** Call synchronously from a click: Chrome requires user activation for the first download. */
export async function downloadNano(mode: NanoMode, progress: (fraction: number) => void) {
  const api = promptApi();
  if (!api) throw new Error('Prompt API not available');
  const session = await api.create({
    ...optionsFor(mode),
    monitor: (monitor) =>
      monitor.addEventListener('downloadprogress', (event) => progress(event.loaded)),
  });
  session.destroy();
}

/** Never allow the SDK to send local prompts, especially image bytes, to a cloud model. */
export async function generateWithNano(
  app: FirebaseApp,
  mode: NanoMode,
  parts: Part[],
  responseConstraint: object,
  signal: AbortSignal | undefined,
): Promise<string> {
  signal?.throwIfAborted();
  if ((await nanoStatus(mode)).state !== 'available') throw new Error('Gemini Nano is not ready');
  signal?.throwIfAborted();
  const promptOptions = { responseConstraint, ...(signal ? { signal } : {}) };
  const model = getGenerativeModel(getAI(app), {
    mode: InferenceMode.ONLY_ON_DEVICE,
    onDeviceParams: {
      createOptions: { ...optionsFor(mode), ...(signal ? { signal } : {}) },
      promptOptions,
    },
  });
  // The Node SDK has no Chrome adapter and can ignore ONLY_ON_DEVICE. Fail closed.
  if (!(model as unknown as { chromeAdapter?: unknown }).chromeAdapter) {
    throw new Error('Firebase AI Logic Chrome adapter not installed');
  }
  const result = await model.generateContent({ contents: [{ role: 'user', parts }] });
  signal?.throwIfAborted();
  if (result.response.inferenceSource !== InferenceSource.ON_DEVICE)
    throw new Error('Expected local inference');
  return result.response.text();
}

export class NanoUnavailableError extends Error {
  override name = 'NanoUnavailableError';
}

/** Use the native media types, without SDK base64 conversion or any network fallback. */
export async function promptNanoMedia(
  media: MediaPrompt['content'][1],
  instructions: string,
  signal: AbortSignal,
  responseConstraint?: object,
): Promise<string> {
  signal.throwIfAborted();
  const api = promptApi();
  if (!api || !globalThis.isSecureContext)
    throw new NanoUnavailableError('Chrome Prompt API is not available in this context');
  const options = optionsFor(media.type);
  // Preserve browser exceptions from both availability and create for diagnostics.
  const availability = await api.availability(options);
  signal.throwIfAborted();
  if (availability !== 'available')
    throw new NanoUnavailableError(`LanguageModel.availability(${media.type}): ${availability}`);
  const session = await api.create({ ...options, signal });
  try {
    signal.throwIfAborted();
    const messages: MediaPrompt[] = [
      { role: 'user', content: [{ type: 'text', value: instructions }, media] },
    ];
    const promptOptions = { signal, ...(responseConstraint ? { responseConstraint } : {}) };
    if (session.measureContextUsage && session.contextWindow !== undefined) {
      const used = await session.measureContextUsage(messages, promptOptions);
      const remaining = session.contextWindow - (session.contextUsage ?? 0);
      if (used >= remaining) {
        throw new DOMException(
          `Prompt uses ${used} tokens; ${remaining} remain in the Nano session`,
          'QuotaExceededError',
        );
      }
    }
    return await session.prompt(messages, promptOptions);
  } finally {
    session.destroy();
  }
}
