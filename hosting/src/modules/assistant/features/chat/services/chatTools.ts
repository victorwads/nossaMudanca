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
import { defaultMoveId } from '../../webmcp/services/modelContext';
import { PRESENTATION_TOOL } from '../models/chatPresentation';
import type { ChatTool, ChatToolOutput } from '../models/chatTurn';
import { modelMessages } from '../models/modelMessages';
import type { ChatReferencePort } from './chatEntityResolver';
import { resolveChatPresentation } from './chatPresentationResolver';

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
export function toToolResponse(result: ToolCallResult): ChatToolOutput {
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

  const image = result.content.find((part) => part.type === 'image');
  const response: Record<string, unknown> = { result: value };
  const output: ChatToolOutput = { response };
  if (image && VISION_MIME_TYPES.has(image.mimeType)) {
    output.image = { mimeType: image.mimeType, data: image.data };
  } else if (image) {
    response.note = modelMessages.imageUnsupported;
  }
  return output;
}

type ChatToolsPort = AppToolsPort & ChatReferencePort;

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
      needsConfirmation: tool.annotations.destructiveHint === true,
      readOnly: tool.annotations.readOnlyHint === true,
      execute: async (args) => {
        const input = takesMove ? defaultMoveId(args, moveId) : args;
        const result = await callAppTool(tool, port, { ...ctx, currentMoveId: moveId }, input, {
          preserveEmptyFields: tool.name === 'boxes_list_pending_review',
          ...(onUnexpectedError ? { onUnexpectedError } : {}),
        });
        return toToolResponse(result);
      },
    };
  });
  const tool = assistantUiTools[PRESENTATION_TOOL];
  const show: ChatTool = {
    declaration: {
      name: PRESENTATION_TOOL,
      description: tool.description,
      parameters: assistantUiToolSchema(tool.input),
    },
    needsConfirmation: false,
    readOnly: true,
    async execute(args) {
      const parsed = tool.input.safeParse(args);
      if (!parsed.success) return { response: { error: modelMessages.invalidPresentation } };
      const { shown, unavailable, presentation } = await resolveChatPresentation(
        port,
        ctx,
        moveId,
        parsed.data.items,
      );
      const response = shown.length
        ? { result: { shown, unavailable } }
        : { error: modelMessages.invalidPresentation, unavailable };
      return { response, presentation };
    },
  };
  return [...dataTools, show];
}
