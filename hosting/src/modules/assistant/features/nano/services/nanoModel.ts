import type { LanguageModelCreateOptions } from 'firebase/ai';

export const NANO_PROVIDER = 'gemini-nano-local';
export const NANO_MODEL = 'gemini-nano';
export type NanoMode = 'text' | 'image' | 'audio';
type Availability = 'available' | 'downloadable' | 'downloading' | 'unavailable';
export type NanoStatus =
  | { state: Exclude<Availability, 'unavailable'> }
  | { state: 'unavailable'; reason: 'desktop' | 'secure' | 'browser' | 'model' };

type MediaInput = { type: 'image'; value: Blob } | { type: 'audio'; value: AudioBuffer };
interface NanoPrompt {
  role: 'user';
  content: [{ type: 'text'; value: string }, MediaInput?];
}
export interface NanoUsage {
  inputTokens: number;
  outputTokens: number;
  estimated: boolean;
}
interface NativeSession {
  destroy(): void;
  prompt(
    messages: NanoPrompt[],
    options: { signal?: AbortSignal; responseConstraint?: object },
  ): Promise<string>;
  measureContextUsage?(
    messages: NanoPrompt[],
    options: { signal?: AbortSignal; responseConstraint?: object },
  ): Promise<number>;
  measureInputUsage?: NativeSession['measureContextUsage'];
  inputUsage?: number;
  inputQuota?: number;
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
  if (typeof window !== 'undefined')
    window.dispatchEvent(new Event('nossaMudanca.nano.downloaded'));
}

export class NanoUnavailableError extends Error {
  override name = 'NanoUnavailableError';
}

const estimateText = (text: string) => Math.ceil(text.length / 4);

async function promptNano(
  instructions: string,
  media: MediaInput | undefined,
  signal: AbortSignal | undefined,
  responseConstraint?: object,
  onUsage?: (usage: NanoUsage) => void,
) {
  signal?.throwIfAborted();
  const api = promptApi();
  if (!api || !globalThis.isSecureContext)
    throw new NanoUnavailableError('Chrome Prompt API is not available in this context');
  const mode = media?.type ?? 'text';
  const options = optionsFor(mode);
  const availability = await api.availability(options);
  signal?.throwIfAborted();
  if (availability !== 'available')
    throw new NanoUnavailableError(`LanguageModel.availability(${mode}): ${availability}`);
  const session = await api.create({ ...options, ...(signal ? { signal } : {}) });
  try {
    signal?.throwIfAborted();
    const text = { type: 'text', value: instructions } as const;
    const messages: NanoPrompt[] = [{ role: 'user', content: media ? [text, media] : [text] }];
    const promptOptions = {
      ...(signal ? { signal } : {}),
      ...(responseConstraint ? { responseConstraint } : {}),
    };
    const measure =
      session.measureInputUsage?.bind(session) ?? session.measureContextUsage?.bind(session);
    const context = () => session.inputUsage ?? session.contextUsage;
    const before = context();
    let measured: number | undefined;
    if (measure) {
      try {
        const used = await measure(messages, promptOptions);
        if (Number.isFinite(used) && used > 0) measured = used;
      } catch {
        signal?.throwIfAborted();
        // Optional telemetry must not block generation on older implementations.
      }
    }
    const quota = session.inputQuota ?? session.contextWindow;
    if (measured !== undefined && quota !== undefined && measured >= quota - (before ?? 0)) {
      throw new DOMException('Prompt exceeds the remaining Nano context', 'QuotaExceededError');
    }
    const output = await session.prompt(messages, promptOptions);
    if (onUsage) {
      const after = context();
      const outputDelta =
        before !== undefined && after !== undefined && measured !== undefined
          ? after - before - measured
          : NaN;
      const outputMeasured =
        Number.isFinite(outputDelta) && (outputDelta > 0 || (outputDelta === 0 && !output));
      const mediaEstimate =
        media?.type === 'image' ? 256 : media ? Math.ceil(media.value.duration * 25) : 0;
      onUsage({
        inputTokens: measured ?? estimateText(instructions) + mediaEstimate,
        outputTokens: outputMeasured ? outputDelta : estimateText(output),
        estimated: measured === undefined || !outputMeasured,
      });
    }
    signal?.throwIfAborted();
    return output;
  } finally {
    session.destroy();
  }
}

/** Native prompts never fall back to the network. */
export function promptNanoText(
  text: string,
  signal: AbortSignal | undefined,
  responseConstraint: object,
  onUsage: (usage: NanoUsage) => void,
) {
  return promptNano(text, undefined, signal, responseConstraint, onUsage);
}

export function promptNanoMedia(
  media: MediaInput,
  instructions: string,
  signal: AbortSignal,
  responseConstraint?: object,
  onUsage?: (usage: NanoUsage) => void,
) {
  return promptNano(instructions, media, signal, responseConstraint, onUsage);
}
