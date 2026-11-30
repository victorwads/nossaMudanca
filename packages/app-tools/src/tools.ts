import type { z } from "zod";
import { boxesModule } from "./modules/boxes.js";
import { homeModule } from "./modules/home.js";
import { moveModule } from "./modules/move.js";
import { truckModule } from "./modules/truck.js";

export type { ToolAnnotations } from "./declaration.js";
export { dimensionsSchema } from "./modules/boxes.js";

export const appToolModules = [
  moveModule,
  boxesModule,
  homeModule,
  truckModule,
] as const;
type AppToolModule = (typeof appToolModules)[number];
export type ToolModule = AppToolModule["name"];

function qualifyTool<Module extends string, Tool extends { name: string }>(
  module: Module,
  moduleTitle: string,
  tool: Tool,
) {
  const { name, ...definition } = tool;
  return {
    ...definition,
    name: `${module}_${name as Tool["name"]}` as const,
    module,
    moduleTitle,
  };
}

type QualifiedTool<
  Module extends string,
  Tool extends { name: string },
> = Tool extends unknown ? ReturnType<typeof qualifyTool<Module, Tool>> : never;

type ToolsOf<Module extends AppToolModule> = Module extends AppToolModule
  ? QualifiedTool<Module["name"], Module["tools"][number]>
  : never;

export type AnyAppTool = ToolsOf<AppToolModule>;
export type ToolName = AnyAppTool["name"];

/** Registro compilado: nomes locais só ganham prefixo aqui. */
export const appTools = appToolModules.flatMap(({ name, title, tools }) =>
  tools.map((tool) => qualifyTool(name, title, tool)),
) as readonly AnyAppTool[];

type ToolSchemas = { [Tool in AnyAppTool as Tool["name"]]: Tool["input"] };
export const schemas = Object.fromEntries(
  appTools.map(({ name, input }) => [name, input]),
) as ToolSchemas;
export type ToolInput<Name extends ToolName> = z.output<ToolSchemas[Name]>;
