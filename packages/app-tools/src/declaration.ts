import type { z } from "zod";
import type { AppToolsPort, ToolContext } from "./port.js";
import type { ToolSummarizer } from "./toolSummaries.js";

export interface ToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
}

interface ToolDetails<Input extends z.ZodObject> {
  icon: string;
  progressLabel: { pt: string; en: string };
  title: string;
  description: string;
  /** Valid sample input for documentation only. Never used to execute the tool. */
  example: z.input<Input>;
  annotations: ToolAnnotations;
  result: "json" | "media";
  /** Optional localized UI summary of a successful result; omitted from tool transports. */
  summarize?: ToolSummarizer;
  run(
    port: AppToolsPort,
    ctx: ToolContext,
    input: z.output<Input>,
  ): Promise<unknown>;
}

/** A ferramenta declara só o nome local; o registro aplica o namespace do módulo. */
export function defineTool<
  const Name extends string,
  Input extends z.ZodObject,
>(
  name: Name,
  input: Input,
  details: ToolDetails<NoInfer<Input>>,
): { name: Name; input: Input } & ToolDetails<Input> {
  return { name, input, ...details };
}

export const read: ToolAnnotations = { readOnlyHint: true };
export const edit: ToolAnnotations = { idempotentHint: true };
/** Remoções são lógicas (deletedAt/deletedBy). */
export const softDelete: ToolAnnotations = {
  destructiveHint: true,
  idempotentHint: true,
};
