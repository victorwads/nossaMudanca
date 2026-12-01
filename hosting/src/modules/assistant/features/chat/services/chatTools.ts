import {
  appTools,
  assistantUiTools,
  assistantUiToolSchema,
  callAppTool,
  toolInputJsonSchema,
  type AppToolsPort,
  type ToolCallResult,
  type ToolContext,
} from '@nossa-mudanca/app-tools';
import { collectChatMedia, type ResolvedChatMedia } from '../models/chatMedia';
import type { ChatTool, ChatToolOutput } from '../models/chatTurn';
import { modelMessages } from '../models/modelMessages';
import { resolveChatEntities } from './chatEntityResolver';

const VISION_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);

/** Remove download tokens and audio base64 from chat payloads. MCP/WebMCP keep their contract. */
function stripMediaPayload(key: string, value: unknown): unknown {
  return key === 'base64' || key === 'url' || key === 'urlExpiresAt' ? undefined : value;
}

/** Result from the data tool; pixels travel separately from the serializable transcript. */
export function toToolResponse(result: ToolCallResult, moveId: string): ChatToolOutput {
  const text = result.content
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join('\n');
  if (result.isError) return { response: { error: text || 'Erro ao executar a ferramenta.' } };
  let value: unknown = text;
  try {
    value = JSON.parse(text, stripMediaPayload);
  } catch {
    // Plain text result.
  }
  const media = collectChatMedia(value, moveId);
  const image = result.content.find((part) => part.type === 'image');
  const response: Record<string, unknown> = { result: value };
  const output: ChatToolOutput = { response, ...(media.length ? { media } : {}) };
  if (image && VISION_MIME_TYPES.has(image.mimeType)) {
    output.image = { mimeType: image.mimeType, data: image.data };
  } else if (image) {
    response.note = modelMessages.imageUnsupported;
  }
  return output;
}

interface ChatToolsPort extends AppToolsPort {
  resolveMedia(ctx: ToolContext, path: string): Promise<ResolvedChatMedia>;
}

/** Shared data tools run as the signed-in user. Presentation tools only affect this chat. */
export function createChatTools(
  port: ChatToolsPort,
  ctx: ToolContext,
  moveId: string,
  onUnexpectedError?: (tool: string, error: unknown) => void,
): ChatTool[] {
  const dataTools: ChatTool[] = appTools.map((tool) => {
    const parameters = toolInputJsonSchema(tool);
    const properties = (parameters.properties ?? {}) as Record<string, unknown>;
    const takesMove = 'moveId' in properties;
    return {
      declaration: { name: tool.name, description: tool.description, parameters },
      needsConfirmation: tool.annotations.readOnlyHint !== true,
      execute: async (args) => {
        const input = takesMove && !args.moveId ? { ...args, moveId } : args;
        const result = await callAppTool(tool, port, ctx, input, {
          ...(onUnexpectedError ? { onUnexpectedError } : {}),
        });
        return toToolResponse(result, moveId);
      },
    };
  });
  const uiTools: ChatTool[] = Object.entries(assistantUiTools).map(([name, tool]) => ({
    declaration: {
      name,
      description: tool.description,
      parameters: assistantUiToolSchema(tool.input),
    },
    needsConfirmation: false,
    async execute(args) {
      if (name === 'assistant_show_entities') {
        const parsed = assistantUiTools.assistant_show_entities.input.safeParse(args);
        if (!parsed.success) return { response: { error: modelMessages.invalidPresentation } };
        const entities = await resolveChatEntities(port, ctx, moveId, parsed.data.entities);
        if (!entities.length) return { response: { error: modelMessages.invalidPresentation } };
        return { entities, response: { result: { shown: entities.map(({ entity }) => entity) } } };
      }
      const parsed = (
        name === 'assistant_show_image'
          ? assistantUiTools.assistant_show_image
          : assistantUiTools.assistant_show_audio
      ).input.safeParse(args);
      if (!parsed.success) return { response: { error: modelMessages.invalidPresentation } };
      const { path, caption } = parsed.data;
      const [ref] = collectChatMedia({ path }, moveId);
      if (!ref) return { response: { error: modelMessages.invalidPresentation } };
      const source = await port.resolveMedia(ctx, path).catch(() => null);
      if (!source?.blob) return { response: { error: modelMessages.mediaUnavailable } };
      return {
        response: { result: { shown: true, path } },
        media: [{ ...ref, ...(caption ? { caption } : {}) }],
      };
    },
  }));
  return [...dataTools, ...uiTools];
}
