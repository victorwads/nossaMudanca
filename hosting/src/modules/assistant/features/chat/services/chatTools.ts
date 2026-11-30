import {
  appTools,
  callAppTool,
  toolInputJsonSchema,
  type AppToolsPort,
  type ToolCallResult,
  type ToolContext,
} from '@nossa-mudanca/app-tools';
import type { ChatTool } from '../models/chatTurn';
import { modelMessages } from '../models/modelMessages';

/** Resultado MCP → resposta de função do modelo ({ result } ou { error }). */
export function toToolResponse(result: ToolCallResult): Record<string, unknown> {
  const texts = result.content.flatMap((part) => (part.type === 'text' ? [part.text] : []));
  const text = texts.join('\n');
  if (result.isError) return { error: text || 'Erro ao executar a ferramenta.' };
  const hasImage = result.content.some((part) => part.type === 'image');
  let value: unknown = text;
  try {
    value = JSON.parse(text);
  } catch {
    // texto livre: vai como está
  }
  return hasImage ? { result: value, note: modelMessages.imageOmitted } : { result: value };
}

/**
 * Ferramentas de @nossa-mudanca/app-tools para o chat, executadas pela porta web local como o
 * usuário logado. Sem moveId nos argumentos, vale a mudança aberta. Ações que não são só
 * leitura (create/update/remove/change_code...) pedem confirmação.
 */
export function createChatTools(
  port: AppToolsPort,
  ctx: ToolContext,
  moveId: string,
  onUnexpectedError?: (tool: string, error: unknown) => void,
): ChatTool[] {
  return appTools.map((tool) => {
    const parameters = toolInputJsonSchema(tool);
    const properties = (parameters.properties ?? {}) as Record<string, unknown>;
    const takesMove = 'moveId' in properties;
    return {
      declaration: { name: tool.name, description: tool.description, parameters },
      title: tool.title,
      needsConfirmation: tool.annotations.readOnlyHint !== true,
      execute: async (args) => {
        const input = takesMove && !args.moveId ? { ...args, moveId } : args;
        const result = await callAppTool(tool, port, ctx, input, {
          ...(onUnexpectedError ? { onUnexpectedError } : {}),
        });
        return toToolResponse(result);
      },
    };
  });
}

/** Títulos legíveis por nome técnico, para os cartões das chamadas. */
export const chatToolTitles: Readonly<Record<string, string>> = Object.fromEntries(
  appTools.map((tool) => [tool.name, tool.title]),
);
