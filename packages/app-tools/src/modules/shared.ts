import { z } from "zod";

export const id = z
  .string()
  .regex(/^[A-Za-z0-9_-]{1,128}$/, "Identificador inválido.");
const missingMove = "Informe moveId com o ID retornado por move_list.";
export const moveId = z.string({ error: missingMove }).regex(/^[A-Za-z0-9_-]{1,128}$/, missingMove)
  .describe("Move ID returned by move_list.");
export const meters = (max: number) => z.number().positive().max(max);
export const exampleMove = { moveId: "move-id" };
