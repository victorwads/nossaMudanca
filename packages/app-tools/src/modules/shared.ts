import { z } from "zod";

export const id = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,128}$/, "Identificador inválido.");
export const moveId = id.describe("Move ID returned by move_list.");
export const meters = (max: number) => z.number().positive().max(max);
export const exampleMove = { moveId: "move-id" };
