import { z } from "zod";
import { BOX_CODE_PATTERN, parseAudioPath, parsePhotoPath } from "./paths.js";
import type { ToolName } from "./tools.js";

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
  caption: z.string().trim().min(1).max(240).optional().describe("Omit unless a short verified fact adds context not shown in the evidence. Do not describe the media."),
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
    description: "Show only the strongest evidence inline: 1–2 photos first, or one relevant recording, then box links. Omit captions by default. Use exact IDs from tools, not URLs.",
    input: z.object({
      items: z.array(showItemSchema).min(1).max(20),
      display: z.enum(["references", "inline"]).optional().describe("Use inline (default) for evidence that answers the question; it appears within the reply. Use references for secondary navigation links."),
    }).strict(),
  },
} as const;

/** Chat-only discovery tool: declared by the chat catalog, never by the MCP/WebMCP registries. */
export const assistantDiscoveryToolName = "tools_enable_domains";
export const assistantDiscoveryToolTitle = "Enable tool domains";

/** Every tool a person may meet in the documentation: data tools plus the chat-only ones. */
export type AssistantReferenceToolName =
  | ToolName
  | keyof typeof assistantUiTools
  | typeof assistantDiscoveryToolName;

export function assistantUiToolSchema(input: z.ZodObject): Record<string, unknown> {
  return z.toJSONSchema(input, { io: "input" });
}
