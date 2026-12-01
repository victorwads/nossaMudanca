import { z } from "zod";
import { defineTool, read } from "../declaration.js";
import { summarizeLists, summarizeMove } from "../toolSummaries.js";
import { exampleMove, id, moveId } from "./shared.js";

const notes = z
  .string()
  .trim()
  .max(4000)
  .describe("Free-form notes about the move.");
const location = z
  .object({
    address: z.string().trim().max(300).optional(),
    scheduledAt: z
      .string()
      .trim()
      .max(40)
      .optional()
      .describe(
        "Local date and time, e.g. 2026-11-30T09:00. An empty string clears it.",
      ),
  })
  .describe("Address and scheduled time. Only supplied fields change.");

export const moveModule = {
  name: "move",
  title: "Move",
  tools: [
    defineTool("list", z.object({}), {
      icon: "map-pin",
      progressLabel: { pt: "Listando mudanças", en: "Listing moves" },
      title: "List moves",
      summarize: summarizeLists("moves"),
      annotations: read,
      result: "json",
      description: "Lists moves the authenticated user belongs to.",
      example: {},
      run: (port, ctx): Promise<unknown> => port.listMoves(ctx),
    }),
    defineTool("upsert", z.object({
      id: id.optional().describe("Move ID to update. Omit to create a new move."),
      name: z.string().trim().min(1).max(120).optional(),
      origin: location.optional(), destination: location.optional(), notes: notes.optional(),
    }).refine(({ id, name }) => id !== undefined || name !== undefined, "Informe name ao criar uma mudança."), {
      icon: "map-pin", progressLabel: { pt: "Salvando a mudança", en: "Saving the move" },
      title: "Upsert move", annotations: {}, result: "json",
      description: "With id, updates supplied fields of an existing member move. Without id, creates a move and requires name. Moves cannot be deleted.",
      example: { name: "Summer move" },
      run: (port, ctx, input): Promise<unknown> => port.upsertMove(ctx, input),
    }),
    defineTool("get", z.object({ moveId }), {
      title: "Get move",
      summarize: summarizeMove,
      icon: "map-pin",
      progressLabel: { pt: "Lendo a mudança", en: "Reading the move" },
      annotations: read,
      result: "json",
      description:
        "Gets move metadata (dates, addresses and times, notes, creator, members and memberProfiles) and aggregate counts only. Includes box prefix, transport and status totals, item and media totals, pending AI work, and whether a floor plan and truck configuration exist. Use boxes_search to locate items or boxes_get_box for box contents.",
      example: exampleMove,
      run: (port, ctx, input): Promise<unknown> =>
        port.getMove(ctx, input),
    }),
  ],
} as const;
