import { z } from "zod";
import { BOX_CODE_PATTERN, parseAudioPath, parsePhotoPath } from "./paths.js";

const types = ["box", "item", "model", "furniture", "room", "move", "transport", "material"] as const;
const entityId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const boxCode = entityId.regex(BOX_CODE_PATTERN);

function validEntity({ type, id, boxCode }: { type: string; id: string; boxCode?: string | undefined }) {
  if (type === "item") return boxCode !== undefined;
  if (boxCode !== undefined) return false;
  if (type === "box") return BOX_CODE_PATTERN.test(id);
  if (type === "transport" || type === "truck") return id === "truck";
  if (type === "apartment") return id === "apartment";
  return true;
}

/** Includes old reference types solely to reopen saved presentations. */
export const assistantEntitySchema = z.object({
  type: z.enum([...types, "truck", "apartment"]),
  id: entityId,
  boxCode: boxCode.optional(),
}).strict().refine(validEntity);
export type AssistantEntity = z.output<typeof assistantEntitySchema>;

// A flat object with an enum is supported by both Firebase AI Logic schema dialects.
const showItemSchema = z.object({
  type: z.enum([...types, "photo", "audio"]).describe("Type of the existing thing to show. Use material for textures in the material catalog."),
  id: z.string().min(1).max(600).describe("The real ID from a data tool; use box code for box, the full document path for photo/audio, the open move ID for move, or truck for transport."),
  boxCode: boxCode.optional().describe("Required for item only: the code of the box containing it."),
  caption: z.string().trim().min(1).max(240).optional().describe("Optional short caption in the user’s language, based on verified data."),
}).strict().refine((entry) => {
  if (entry.type === "photo") return entry.boxCode === undefined && parsePhotoPath(entry.id) !== null;
  if (entry.type === "audio") return entry.boxCode === undefined && parseAudioPath(entry.id) !== null;
  return entityId.safeParse(entry.id).success && validEntity(entry);
}, "Use a valid ID or document path for this type.");
export type AssistantShowItem = z.output<typeof showItemSchema>;

/** Presentation uses the active chat timeline, not the global MCP/WebMCP registries. */
export const assistantUiTools = {
  ui_show: {
    title: "Show selected items",
    example: { display: "references", items: [{ type: "box", id: "CX-026" }] },
    icon: "panels-top-left",
    progressLabel: { pt: "Mostrando na resposta", en: "Showing in the reply" },
    description: "Present selected, directly relevant app references to the user in this chat. Data tools do not display cards or media automatically. Use exact IDs or media document paths from their results. Never pass URLs or blindly copy all search results. Captions are optional. This does not let you see a photo; use boxes_get_photo_image for inspection.",
    input: z.object({
      items: z.array(showItemSchema).min(1).max(20),
      display: z.enum(["references", "inline"]).optional().describe("Use references (default) for compact navigation links. Use inline when the selected media or list is part of the answer; it appears after the opening paragraph of your next reply."),
    }).strict(),
  },
} as const;

export function assistantUiToolSchema(input: z.ZodObject): Record<string, unknown> {
  return z.toJSONSchema(input, { io: "input" });
}
