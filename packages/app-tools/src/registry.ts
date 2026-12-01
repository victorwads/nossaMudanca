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
import type { PhotoImage } from "./types.js";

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

/** Valida a entrada, chama a porta e converte o resultado no formato MCP/WebMCP. */
export async function callAppTool(
  tool: AnyAppTool,
  port: AppToolsPort,
  ctx: ToolContext,
  args: unknown,
  options: CallOptions = {},
): Promise<ToolCallResult> {
  const parsed = tool.input.safeParse(args ?? {});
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
    if (tool.result === "image") {
      const { photo, base64, mimeType } = result as PhotoImage;
      return {
        content: [
          { type: "image", data: base64, mimeType },
          text(serializeToolPayload(photo)),
        ],
      };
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
  options: CallOptions & { includeLegacyAliases?: boolean } = {},
): void {
  for (const tool of appTools) {
    server.registerTool(
      tool.name,
      {
        title: groupedTitle(tool),
        description: tool.description,
        inputSchema: tool.input.shape,
        annotations: tool.annotations,
        _meta: { "nossamudanca.web.app/module": tool.module },
      },
      // A validação completa (inclusive refinements) acontece em callAppTool.
      (args) => callAppTool(tool, port, ctx, args, options),
    );
    if (options.includeLegacyAliases && tool.name === "boxes_list_pending_review") {
      server.registerTool("boxes_list_boxes_needing_review", {
        title: "Boxes: List pending item reviews (legacy alias)",
        description: `Deprecated alias of ${tool.name}. ${tool.description}`,
        inputSchema: tool.input.shape,
        annotations: tool.annotations,
        _meta: { "nossamudanca.web.app/module": tool.module },
      }, (args) => callAppTool(tool, port, ctx, args, options));
    }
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

export function toolInputJsonSchema(tool: AnyAppTool): Record<string, unknown> {
  return z.toJSONSchema(tool.input, {
    io: "input",
    unrepresentable: "any",
  }) as Record<string, unknown>;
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
