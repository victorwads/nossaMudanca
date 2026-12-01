import { z } from "zod";
import { BOX_CODE_PATTERN, parseAudioPath, parsePhotoPath } from "./paths.js";

const caption = z.string().trim().min(1).max(240).optional();

const entityId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const boxCode = entityId.regex(BOX_CODE_PATTERN);
export const assistantEntitySchema = z.object({
  type: z.enum(["box", "item", "truck", "apartment", "room", "furniture", "material", "model"]),
  id: entityId.describe("Use the real ID from an app tool, the box code for box, truck for truck, or apartment for apartment."),
  boxCode: boxCode.optional().describe("Required only for item: the code of the box containing it."),
}).strict().refine(({ type, id, boxCode: parent }) => {
  if (type === "item") return parent !== undefined;
  if (parent !== undefined) return false;
  if (type === "box") return BOX_CODE_PATTERN.test(id);
  if (type === "truck" || type === "apartment") return id === type;
  return true;
});
export type AssistantEntity = z.output<typeof assistantEntitySchema>;

/** Presentation only: these need the active chat timeline and are never MCP tools. */
export const assistantUiTools = {
  assistant_show_entities: {
    icon: "panels-top-left",
    progressLabel: { pt: "Mostrando atalhos", en: "Showing shortcuts" },
    description: "Shows clickable cards for real app entities in the current move. Use IDs from earlier app results; never provide URLs or invent IDs. Use these cards when listing entities or offering to open an app screen. For example, after home_list_materials, pass each relevant material as {type: material, id: its real ID}.",
    input: z.object({ entities: z.array(assistantEntitySchema).min(1).max(20) }).strict(),
  },
  assistant_show_image: {
    icon: "image",
    progressLabel: { pt: "Destacando foto", en: "Showing photo" },
    description: "Highlights one existing photo for the user. Use the photo document path returned by a boxes tool, not a URL. Add a concise caption in the user’s language if useful. This does not let you see the image; call boxes_get_photo_image to inspect it.",
    input: z.object({
      path: z.string().max(600).refine((path) => parsePhotoPath(path) !== null),
      caption,
    }).strict(),
  },
  assistant_show_audio: {
    icon: "audio-lines",
    progressLabel: { pt: "Destacando áudio", en: "Showing audio" },
    description: "Highlights a playable recording and its saved transcript for the user. Use the audio document path returned by a boxes tool, not a URL. Add a concise caption in the user’s language if useful.",
    input: z.object({
      path: z.string().max(600).refine((path) => parseAudioPath(path) !== null),
      caption,
    }).strict(),
  },
} as const;

export function assistantUiToolSchema(input: z.ZodObject): Record<string, unknown> {
  return z.toJSONSchema(input, { io: "input" });
}
