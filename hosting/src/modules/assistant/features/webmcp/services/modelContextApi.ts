import type { JsonSchemaTool, ToolCallResult } from '@nossa-mudanca/app-tools';

/** Ferramenta no formato do WebMCP (`document.modelContext.registerTool`). */
export interface ModelContextTool {
  name: string;
  title?: string;
  module: JsonSchemaTool['module'];
  description: string;
  inputSchema: Record<string, unknown>;
  annotations?: JsonSchemaTool['annotations'];
  execute: (input: unknown, client?: unknown) => Promise<ToolCallResult>;
}

/**
 * Subconjunto do WebMCP usado aqui. Chrome 151+ devolve Promise em registerTool e desregistra
 * pelo AbortSignal (148+); versões antigas tinham unregisterTool.
 */
export interface ModelContextLike {
  registerTool(tool: ModelContextTool, options?: { signal?: AbortSignal }): unknown;
  unregisterTool?: (name: string) => void;
}

/** Mudança aberta no app: vira o moveId padrão das ferramentas. */
export interface CurrentMoveContext {
  id: string;
  /** Frase acrescentada à descrição de moveId (já traduzida). */
  hint: string;
}

const isModelContext = (value: unknown): value is ModelContextLike =>
  typeof (value as { registerTool?: unknown } | null | undefined)?.registerTool === 'function';

/** `document.modelContext` (atual) ou `navigator.modelContext` (Chrome < 152); null sem WebMCP. */
export function findModelContext(
  scope: { document?: unknown; navigator?: unknown } = globalThis,
): ModelContextLike | null {
  for (const host of [scope.document, scope.navigator]) {
    const candidate = (host as { modelContext?: unknown } | undefined)?.modelContext;
    if (isModelContext(candidate)) return candidate;
  }
  return null;
}
