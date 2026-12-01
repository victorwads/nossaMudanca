import type { ResponseCreateParamsNonStreaming } from 'openai/resources/responses/responses';
import { openAiClient } from '../../openai/services/openAiClient';
import { openAiModelOf, type OpenAiDeviceConfig } from '../../openai/services/openAiDeviceStorage';
import { bytesToBase64 } from '../../webmcp/models/base64';
import { MediaProcessingError } from './mediaFailures';
import type { MediaUsageRecord } from './mediaEngines';

export const OPENAI_PROVIDER = 'openai';
/**
 * The chat models (gpt-6-luna and the other GPT-6 lines) accept text and images only and do not list
 * /v1/audio/transcriptions, so recordings use OpenAI's dedicated transcription model.
 */
export const OPENAI_TRANSCRIBE_MODEL = 'gpt-transcribe';
/** The API accepts files up to 25 MB; stay below it. */
export const OPENAI_TRANSCRIBE_MAX_BYTES = 24 * 1024 * 1024;

const PHOTO_SCHEMA = {
  type: 'object',
  properties: { description: { type: 'string' }, extractedText: { type: 'string' } },
  required: ['description', 'extractedText'],
  additionalProperties: false,
};

/** Safe facts only: no keys, prompts, transcripts or response bodies reach the failure store. */
function openAiFailure(error: unknown, OpenAI: Awaited<ReturnType<typeof openAiClient>>['OpenAI']) {
  if (error instanceof DOMException && error.name === 'AbortError') return error;
  const status: unknown = error instanceof OpenAI.APIError ? error.status : undefined;
  const code: unknown = error instanceof OpenAI.APIError ? error.code : undefined;
  const safeCode = typeof code === 'string' && /^[\w.-]{1,60}$/.test(code) ? ` ${code}` : '';
  const detail = new Error(
    `OpenAI request failed${typeof status === 'number' ? ` (${status}${safeCode})` : error instanceof OpenAI.APIConnectionTimeoutError ? ' (timeout)' : ''}`,
  );
  const billing = code === 'insufficient_quota' || code === 'billing_hard_limit_reached';
  return new MediaProcessingError(billing || status === 429 ? 'quota' : 'cloud', detail);
}

function timeoutFor(config: OpenAiDeviceConfig, base: number) {
  return config.tier === 'flex' ? base * 2 : base;
}

/** Describes the (already reduced) photo and reads its text; returns the JSON text of the answer. */
export async function analyzePhotoWithOpenAi(
  config: OpenAiDeviceConfig,
  image: Blob,
  instructions: string,
  signal: AbortSignal,
  onUsage?: (usage: MediaUsageRecord) => void,
): Promise<string> {
  signal.throwIfAborted();
  const model = openAiModelOf(config);
  const url = `data:${image.type || 'image/jpeg'};base64,${bytesToBase64(new Uint8Array(await image.arrayBuffer()))}`;
  const { OpenAI, client } = await openAiClient(config.apiKey);
  const params: ResponseCreateParamsNonStreaming = {
    model,
    service_tier: config.tier,
    store: false,
    max_output_tokens: 4096,
    input: [
      {
        role: 'user',
        content: [
          { type: 'input_text', text: instructions },
          { type: 'input_image', detail: 'high', image_url: url },
        ],
      },
    ],
    text: {
      format: { type: 'json_schema', name: 'photo_analysis', strict: true, schema: PHOTO_SCHEMA },
    },
  };
  try {
    const response = await client.responses.create(params, {
      timeout: timeoutFor(config, 40_000),
      signal,
    });
    if (response.usage)
      onUsage?.({
        provider: OPENAI_PROVIDER,
        model,
        inputTokens: response.usage.input_tokens,
        cachedInputTokens: response.usage.input_tokens_details.cached_tokens,
        outputTokens: response.usage.output_tokens,
      });
    if (response.status !== 'completed') throw new MediaProcessingError('invalidResponse');
    return response.output_text;
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof MediaProcessingError) throw error;
    throw openAiFailure(error, OpenAI);
  }
}

const EXTENSIONS: [RegExp, string][] = [
  [/webm/i, 'webm'],
  [/ogg|opus/i, 'ogg'],
  [/mp4|m4a|aac/i, 'm4a'],
  [/mpeg|mp3/i, 'mp3'],
  [/wav/i, 'wav'],
  [/flac/i, 'flac'],
];

/** Containers the transcription endpoint accepts; anything else must be converted first. */
export const openAiAudioExtension = (contentType: string) =>
  EXTENSIONS.find(([pattern]) => pattern.test(contentType))?.[1] ?? null;

/** Transcribes a recording (a whole file or a WAV chunk) with OpenAI's transcription model. */
export async function transcribeWithOpenAi(
  config: OpenAiDeviceConfig,
  audio: Blob,
  signal: AbortSignal,
  onUsage?: (usage: MediaUsageRecord) => void,
): Promise<string> {
  signal.throwIfAborted();
  const extension = openAiAudioExtension(audio.type);
  if (!extension || audio.size > OPENAI_TRANSCRIBE_MAX_BYTES)
    throw new MediaProcessingError('decode', new Error('Audio format not accepted by OpenAI'));
  const { OpenAI, client } = await openAiClient(config.apiKey);
  try {
    const result = await client.audio.transcriptions.create(
      {
        model: OPENAI_TRANSCRIBE_MODEL,
        file: new File([audio], `recording.${extension}`, { type: audio.type }),
      },
      { timeout: 120_000, signal },
    );
    const usage: unknown = (result as { usage?: unknown }).usage;
    const fields = (typeof usage === 'object' && usage !== null ? usage : {}) as Record<
      string,
      unknown
    >;
    const number = (value: unknown) =>
      typeof value === 'number' && Number.isFinite(value) ? value : 0;
    onUsage?.({
      provider: OPENAI_PROVIDER,
      model: OPENAI_TRANSCRIBE_MODEL,
      inputTokens: number(fields.input_tokens),
      outputTokens: number(fields.output_tokens),
      audioSeconds: number(fields.seconds),
    });
    if (typeof result.text !== 'string') throw new MediaProcessingError('invalidResponse');
    return result.text.trim();
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof MediaProcessingError) throw error;
    throw openAiFailure(error, OpenAI);
  }
}
