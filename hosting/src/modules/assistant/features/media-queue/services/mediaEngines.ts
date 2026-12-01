import type { FirebaseApp } from 'firebase/app';
import type { OpenAiDeviceConfig } from '../../openai/services/openAiDeviceStorage';
import type { AnthropicConfig } from '../../anthropic/services/anthropicConfig';
import type { AiTextProvider } from '../../settings/models/aiSettings';
import { NanoUnavailableError, type NanoStatus } from '../../nano/services/nanoModel';
import { MediaProcessingError, type MediaFailureReason } from './mediaFailures';

/** Who may analyse a photo or transcribe a recording, in the order they are tried. */
export type MediaEngine = 'gemini-nano-local' | 'openai' | 'anthropic' | 'google-ai-studio';

export interface MediaPlan {
  order: readonly MediaEngine[];
  /** False while the first engine is still not able to run (Nano downloading, status unknown). */
  ready: boolean;
}

export interface MediaUsageRecord {
  provider: string;
  model: string;
  inputTokens: number;
  cachedInputTokens?: number;
  outputTokens?: number;
  /** Providers that bill by duration (OpenAI transcription) report seconds, not tokens. */
  audioSeconds?: number;
  estimated?: boolean;
}

/** Everything an analysis needs besides the media itself. */
export interface MediaContext {
  app: FirebaseApp;
  language: string;
  order: readonly MediaEngine[];
  openAi: OpenAiDeviceConfig | null;
  anthropic: AnthropicConfig | null;
  onUsage: (usage: MediaUsageRecord) => void;
}

const nanoCanBeUsed = (nano: NanoStatus | null) => nano !== null && nano.state !== 'unavailable';

/**
 * Default order: Gemini Nano when the device has it (or can download it), then the providers the
 * user saved a key for (OpenAI, then Anthropic), and last Google AI, only when the user turned that
 * fallback on. Choosing a provider explicitly narrows the order; the key is the only authorisation
 * OpenAI and Anthropic need. Anthropic takes images but not audio, so a recording skips it: with
 * Anthropic selected, the audio queue follows the Automatic order.
 */
export function mediaPlan(options: {
  kind: 'photo' | 'audio';
  selected: AiTextProvider;
  nano: NanoStatus | null;
  hasOpenAiKey: boolean;
  hasAnthropicKey: boolean;
  googleFallback: boolean;
}): MediaPlan {
  const { kind, nano, hasOpenAiKey, hasAnthropicKey, googleFallback } = options;
  const selected = kind === 'audio' && options.selected === 'anthropic' ? 'auto' : options.selected;
  const device = nanoCanBeUsed(nano) || selected === 'gemini-nano-local';
  const order: MediaEngine[] = [];
  if (selected === 'auto' || selected === 'google-ai-studio' || selected === 'gemini-nano-local') {
    if (device) order.push('gemini-nano-local');
  }
  if ((selected === 'auto' || selected === 'openai') && hasOpenAiKey) order.push('openai');
  if (kind === 'photo' && (selected === 'auto' || selected === 'anthropic') && hasAnthropicKey)
    order.push('anthropic');
  if ((selected === 'auto' || selected === 'google-ai-studio') && googleFallback)
    order.push('google-ai-studio');
  // Whether the device has Nano is only known after its status resolves.
  const known = selected === 'openai' || selected === 'anthropic' || nano !== null;
  const first = order[0];
  return {
    order,
    ready:
      known &&
      first !== undefined &&
      (first !== 'gemini-nano-local' || nano?.state === 'available'),
  };
}

/** Stable identity of an order, so a new array with the same engines does not restart a queue. */
export const mediaOrderKey = (order: readonly MediaEngine[]) => order.join(',');

/** Failure to report when the last engine tried gave up, with the first failure as the earlier attempt. */
export function mediaEnginesFailure(
  last: { engine: MediaEngine; error: unknown } | null,
  firstError: unknown,
): MediaProcessingError {
  if (!last) return new MediaProcessingError('nanoUnavailable');
  const { engine, error } = last;
  const reason: MediaFailureReason =
    error instanceof MediaProcessingError
      ? error.reason
      : engine !== 'gemini-nano-local'
        ? 'cloud'
        : error instanceof NanoUnavailableError
          ? 'nanoUnavailable'
          : 'nano';
  if (error === firstError && error instanceof MediaProcessingError) return error;
  return new MediaProcessingError(reason, error, error === firstError ? undefined : firstError);
}
