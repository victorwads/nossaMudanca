import {
  createJsonSchemaTools,
  type AppToolsPort,
  type JsonSchemaTool,
  type ToolContext,
} from '@nossa-mudanca/app-tools';
import type { CurrentMoveContext, ModelContextLike, ModelContextTool } from './modelContextApi';

export { findModelContext } from './modelContextApi';
export type { CurrentMoveContext, ModelContextLike, ModelContextTool } from './modelContextApi';

type JsonObject = Record<string, unknown>;

const MOVE_ALIASES = new Set([
  '',
  'active',
  'current',
  'default',
  'latest',
  'this',
  'atual',
  'ativa',
]);

/** Omitted, blank or alias ("active", "current"…) moveId means the move open in the app. */
export function defaultMoveId(args: JsonObject, moveId: string): JsonObject {
  const value = args.moveId;
  return value === undefined ||
    (typeof value === 'string' && MOVE_ALIASES.has(value.trim().toLowerCase()))
    ? { ...args, moveId }
    : args;
}

/** Com a mudança atual, moveId deixa de ser obrigatório e assume a mudança aberta. */
export function withCurrentMove(
  tool: JsonSchemaTool,
  move: CurrentMoveContext | null,
): ModelContextTool {
  const properties = tool.inputSchema.properties as Record<string, JsonObject> | undefined;
  const moveIdSchema = properties?.moveId;
  const base = {
    name: tool.name,
    title: tool.title,
    module: tool.module,
    description: tool.description,
    annotations: tool.annotations,
  };
  if (!move || !moveIdSchema) {
    return { ...base, inputSchema: tool.inputSchema, execute: (input) => tool.execute(input) };
  }
  const required = Array.isArray(tool.inputSchema.required)
    ? (tool.inputSchema.required as string[]).filter((name) => name !== 'moveId')
    : [];
  const description = [moveIdSchema.description, move.hint].filter(Boolean).join(' ');
  return {
    ...base,
    inputSchema: {
      ...tool.inputSchema,
      properties: { ...properties, moveId: { ...moveIdSchema, default: move.id, description } },
      required,
    },
    execute: (input) => {
      const args = input && typeof input === 'object' ? (input as JsonObject) : {};
      return tool.execute(defaultMoveId(args, move.id));
    },
  };
}

/**
 * Registra todas as ferramentas do app no WebMCP agindo como `ctx.uid`. Abortar `signal`
 * desregistra (logout, troca de mudança). Devolve os nomes registrados com sucesso.
 */
export async function registerWebMcpTools(
  modelContext: ModelContextLike,
  port: AppToolsPort,
  ctx: ToolContext,
  move: CurrentMoveContext | null,
  signal: AbortSignal,
  onError: (tool: string, error: unknown) => void = () => undefined,
): Promise<string[]> {
  const tools = createJsonSchemaTools(port, ctx, { onUnexpectedError: onError });
  const registered: string[] = [];
  // Lido de novo depois de cada await (o TS estreitaria `signal.aborted`).
  const aborted = () => signal.aborted;
  signal.addEventListener(
    'abort',
    () => {
      for (const name of registered) modelContext.unregisterTool?.(name);
    },
    { once: true },
  );
  await Promise.all(
    tools.map(async (tool) => {
      if (aborted()) return;
      try {
        await modelContext.registerTool(withCurrentMove(tool, move), { signal });
        if (aborted()) modelContext.unregisterTool?.(tool.name);
        else registered.push(tool.name);
      } catch (error) {
        onError(tool.name, error);
      }
    }),
  );
  return registered;
}
