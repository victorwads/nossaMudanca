import { z } from "zod";

export const id = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,128}$/, "Identificador inválido.");
const missingMove = "Informe moveId com o ID retornado por move_list.";
export const moveId = z.string({ error: missingMove }).regex(/^[A-Za-z0-9_-]{1,128}$/, missingMove)
  .describe("Optional. Move ID from move_list. Omit it (or pass \"active\") to use the current move in the app, or the most recently used move over MCP.");
/** callAppTool fills moveId before validation, so the parsed input always has it. */
export const optionalMoveId = moveId.optional();
export const meters = (max: number) => z.number().positive().max(max);
export const exampleMove = { moveId: "move-id" };
