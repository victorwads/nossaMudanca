import { z } from "zod";
import { AppToolError } from "./errors.js";
import { serializeToolPayload } from "./toolPayload.js";
import type { AppToolsPort, ToolContext } from "./port.js";
import {
  appTools,
  type AnyAppTool,
  type ToolAnnotations,
  type ToolModule,
  type ToolName,
} from "./tools.js";
import type { MediaContent } from "./types.js";
import { optionalMoveId } from "./modules/shared.js";

export type ToolContent =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: string };

export interface ToolCallResult {
  [key: string]: unknown;
  content: ToolContent[];
  isError?: boolean;
}

export interface CallOptions {
  /** The chat needs explicit empty lists/values for structured review evidence. */
  preserveEmptyFields?: boolean;
  /** Recebe erros inesperados (o cliente só vê uma mensagem genérica). */
  onUnexpectedError?: (tool: string, error: unknown) => void;
}

const text = (value: string): ToolContent => ({ type: "text", text: value });

/** Values models use for "the move I am in"; they resolve like an omitted moveId. */
const MOVE_ALIASES = new Set(["", "active", "current", "default", "latest", "this", "atual", "ativa"]);

const timestamp = (value: unknown) => {
  if (typeof value === "string") return Date.parse(value) || 0;
  if (value && typeof value === "object" && "toMillis" in value && typeof value.toMillis === "function")
    return Number(value.toMillis()) || 0;
  return 0;
};

/**
 * moveId is optional for every tool: omitted, blank or an alias means the move open in the app
 * (ctx.currentMoveId) or, without one (MCP), the user's most recently updated move.
 */
export async function resolveMoveArg(
  tool: AnyAppTool,
  port: AppToolsPort,
  ctx: ToolContext,
  args: unknown,
): Promise<unknown> {
  const shape = (tool.input as { shape?: Record<string, unknown> }).shape;
  if (!shape || !("moveId" in shape)) return args;
  const input = args && typeof args === "object" ? { ...(args as Record<string, unknown>) } : {};
  const value = input.moveId;
  if (value !== undefined && !(typeof value === "string" && MOVE_ALIASES.has(value.trim().toLowerCase())))
    return input;
  if (ctx.currentMoveId) return { ...input, moveId: ctx.currentMoveId };
  const { moves } = await port.listMoves(ctx);
  const recent = [...moves].sort((a, b) => {
    const ra = a as unknown as Record<string, unknown>;
    const rb = b as unknown as Record<string, unknown>;
    return (
      timestamp(rb.updatedAt ?? rb.createdAt) - timestamp(ra.updatedAt ?? ra.createdAt)
    );
  })[0];
  if (!recent) throw new AppToolError("not_found", "Nenhuma mudança encontrada para este usuário.");
  return { ...input, moveId: recent.id };
}

/** Valida a entrada, chama a porta e converte o resultado no formato MCP/WebMCP. */
export async function callAppTool(
  tool: AnyAppTool,
  port: AppToolsPort,
  ctx: ToolContext,
  args: unknown,
  options: CallOptions = {},
): Promise<ToolCallResult> {
  let resolved: unknown;
  try {
    resolved = await resolveMoveArg(tool, port, ctx, args ?? {});
  } catch (error) {
    if (error instanceof AppToolError)
      return { isError: true, content: [text(`${error.code}: ${error.message}`)] };
    throw error;
  }
  const parsed = tool.input.safeParse(resolved);
  if (!parsed.success) {
    return {
      isError: true,
      content: [text("Entrada inválida: " + z.prettifyError(parsed.error))],
    };
  }
  try {
    const run = tool.run as (
      port: AppToolsPort,
      ctx: ToolContext,
      input: unknown,
    ) => Promise<unknown>;
    const result = await run(port, ctx, parsed.data);
    if (tool.result === "media") {
      const resultMedia = result as MediaContent;
      const payload = { type: resultMedia.type, ...resultMedia.media };
      const metadata = text(options.preserveEmptyFields ? JSON.stringify(payload) : serializeToolPayload(payload));
      return { content: resultMedia.type === "photo" && resultMedia.image ? [{ type: "image", ...resultMedia.image }, metadata] : [metadata] };
    }
    return { content: [text(options.preserveEmptyFields ? JSON.stringify(result) : serializeToolPayload(result))] };
  } catch (error) {
    if (error instanceof AppToolError) {
      return {
        isError: true,
        content: [text(`${error.code}: ${error.message}`)],
      };
    }
    options.onUnexpectedError?.(tool.name, error);
    return {
      isError: true,
      content: [text("Erro interno ao executar a ferramenta.")],
    };
  }
}

/**
 * Subconjunto estrutural de McpServer (@modelcontextprotocol/sdk) usado aqui; o pacote
 * não importa o SDK. Recebe o shape zod do objeto de entrada.
 */
export interface ToolRegistrar {
  registerTool(
    name: string,
    config: {
      title?: string;
      description?: string;
      inputSchema?: z.ZodRawShape;
      annotations?: ToolAnnotations;
      _meta?: { "nossamudanca.web.app/module": ToolModule };
    },
    handler: (args: Record<string, unknown>) => Promise<ToolCallResult>,
  ): unknown;
}

/** Registra todas as ferramentas num servidor MCP agindo como ctx.uid. */
export function registerAppTools(
  server: ToolRegistrar,
  port: AppToolsPort,
  ctx: ToolContext,
  options: CallOptions = {},
): void {
  for (const tool of appTools) {
    server.registerTool(
      tool.name,
      {
        title: groupedTitle(tool),
        description: tool.description,
        inputSchema: advertisedShape(tool),
        annotations: tool.annotations,
        _meta: { "nossamudanca.web.app/module": tool.module },
      },
      // A validação completa (inclusive refinements) acontece em callAppTool.
      (args) => callAppTool(tool, port, ctx, args, options),
    );
  }
}

/** Ferramenta no formato JSON Schema, pronto para WebMCP (navigator.modelContext). */
export interface JsonSchemaTool {
  name: ToolName;
  module: ToolModule;
  moduleTitle: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: ToolAnnotations;
  execute(args: unknown): Promise<ToolCallResult>;
}

/** The MCP-facing shape: moveId is optional because callAppTool resolves it. */
function advertisedShape(tool: AnyAppTool): z.ZodRawShape {
  const shape = tool.input.shape as z.ZodRawShape;
  return "moveId" in shape ? { ...shape, moveId: optionalMoveId } : shape;
}

export function toolInputJsonSchema(tool: AnyAppTool): Record<string, unknown> {
  const schema = z.toJSONSchema(tool.input, {
    io: "input",
    unrepresentable: "any",
  }) as Record<string, unknown>;
  // moveId is resolved by callAppTool (current or most recent move), so models may omit it.
  if (Array.isArray(schema.required)) {
    const required = schema.required.filter((key) => key !== "moveId");
    if (required.length) schema.required = required;
    else delete schema.required;
  }
  return schema;
}

function groupedTitle({ moduleTitle, title }: AnyAppTool): string {
  return `${moduleTitle}: ${title}`;
}

function toolMetadata(tool: AnyAppTool) {
  const {
    name,
    module,
    moduleTitle,
    icon,
    progressLabel,
    summarize,
    title,
    description,
    example,
    annotations,
  } = tool;
  return {
    name,
    module,
    moduleTitle,
    icon,
    progressLabel,
    summarize,
    title,
    description,
    example,
    annotations,
    inputSchema: toolInputJsonSchema(tool),
  };
}

/** Metadados para as UIs, sem porta, autenticação ou handlers. */
export const appToolMetadata = appTools.map(toolMetadata);

/** Ferramentas com JSON Schema + execute, para expor via WebMCP no navegador. */
export function createJsonSchemaTools(
  port: AppToolsPort,
  ctx: ToolContext,
  options: CallOptions = {},
): JsonSchemaTool[] {
  return appTools.map((tool) => {
    const { name, module, moduleTitle, description, annotations, inputSchema } =
      toolMetadata(tool);
    return {
      name,
      module,
      moduleTitle,
      title: groupedTitle(tool),
      description,
      annotations,
      inputSchema,
      execute: (args: unknown) => callAppTool(tool, port, ctx, args, options),
    };
  });
}
