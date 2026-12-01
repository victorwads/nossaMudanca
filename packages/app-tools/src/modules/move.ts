import { z } from "zod";
import { defineTool, edit, read } from "../declaration.js";
import { summarizeLists, summarizeMove } from "../toolSummaries.js";
import { exampleMove, moveId } from "./shared.js";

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
    defineTool(
      "create",
      z.object({
        name: z.string().trim().min(1).max(120),
        origin: location.optional(),
        destination: location.optional(),
        notes: notes.optional(),
      }),
      {
        icon: "map-pin",
        progressLabel: { pt: "Criando a mudança", en: "Creating the move" },
        title: "Create move",
        annotations: {},
        result: "json",
        description:
          "Creates a move and adds the authenticated user as a member and creator. Moves cannot be deleted.",
        example: { name: "Summer move" },
        run: (port, ctx, input): Promise<unknown> =>
          port.createMove(ctx, input),
      },
    ),
    defineTool(
      "update",
      z.object({
        moveId,
        name: z.string().trim().min(1).max(120).optional(),
        origin: location.optional(),
        destination: location.optional(),
        notes: notes.optional(),
      }),
      {
        icon: "map-pin",
        progressLabel: { pt: "Atualizando a mudança", en: "Updating the move" },
        title: "Update move",
        annotations: edit,
        result: "json",
        description:
          "Updates the move name, origin and destination (address and time), or notes. Only supplied fields change.",
        example: { ...exampleMove, notes: "Reserve the service elevator" },
        run: (port, ctx, input): Promise<unknown> =>
          port.updateMove(ctx, input),
      },
    ),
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
