import { z } from "zod";
import { defineTool, edit, read } from "../declaration.js";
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
    defineTool("get_overview", z.object({ moveId }), {
      icon: "map-pin",
      progressLabel: { pt: "Lendo a mudança", en: "Reading the move" },
      title: "Get overview",
      annotations: read,
      result: "json",
      description:
        "Summarizes the move, including boxes and items, contributors, timestamps, photo and audio counts, pending AI work, floor plan, and truck.",
      example: exampleMove,
      run: (port, ctx, input): Promise<unknown> =>
        port.getMoveOverview(ctx, input),
    }),
  ],
} as const;
