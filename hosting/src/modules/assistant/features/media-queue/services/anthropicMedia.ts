import {
  AnthropicError,
  anthropicRequest,
  normalizeAnthropicUsage,
  type AnthropicUsage,
} from '../../anthropic/services/anthropicApi';
import { anthropicModelOf, type AnthropicConfig } from '../../anthropic/services/anthropicConfig';
import { bytesToBase64 } from '../../webmcp/models/base64';
import type { MediaUsageRecord } from './mediaEngines';
import { MediaProcessingError } from './mediaFailures';

export const ANTHROPIC_PROVIDER = 'anthropic';
const TOOL = 'report_photo';

/** Anthropic has no audio input: recordings are never sent to it, so there is no transcription here. */
export async function analyzePhotoWithAnthropic(
  config: AnthropicConfig,
  image: Blob,
  instructions: string,
  signal: AbortSignal,
  onUsage?: (usage: MediaUsageRecord) => void,
): Promise<string> {
  signal.throwIfAborted();
  const model = anthropicModelOf(config);
  const data = bytesToBase64(new Uint8Array(await image.arrayBuffer()));
  try {
    const response = (await anthropicRequest(config.apiKey, '/messages', {
      body: {
        model,
        max_tokens: 4096,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'image',
                source: { type: 'base64', media_type: image.type || 'image/jpeg', data },
              },
              { type: 'text', text: instructions },
            ],
          },
        ],
        // A forced tool call is the structured output: the arguments are the JSON answer.
        tools: [
          {
            name: TOOL,
            // Sent to the model, never shown to the user.
            // eslint-disable-next-line i18n-jsx/no-untranslated-string -- model-facing tool description.
            description: 'Report the description and the legible text of the photo.',
            input_schema: {
              type: 'object',
              properties: { description: { type: 'string' }, extractedText: { type: 'string' } },
              required: ['description', 'extractedText'],
            },
          },
        ],
        tool_choice: { type: 'tool', name: TOOL },
      },
      timeoutMs: 80_000,
      signal,
    })) as { content?: unknown; usage?: AnthropicUsage };
    const usage = normalizeAnthropicUsage(response.usage);
    if (usage) onUsage?.({ provider: ANTHROPIC_PROVIDER, model, ...usage });
    const block = (Array.isArray(response.content) ? (response.content as unknown[]) : []).find(
      (item): item is { type: 'tool_use'; name: string; input: unknown } =>
        typeof item === 'object' &&
        item !== null &&
        'type' in item &&
        item.type === 'tool_use' &&
        'name' in item &&
        item.name === TOOL,
    );
    if (!block) throw new MediaProcessingError('invalidResponse');
    return JSON.stringify(block.input);
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof MediaProcessingError) throw error;
    if (error instanceof AnthropicError)
      throw new MediaProcessingError(
        error.failure === 'billing' || error.failure === 'rate' ? 'quota' : 'cloud',
        error,
      );
    throw error;
  }
}
