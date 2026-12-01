import { z } from "zod";
import { parseAudioPath, parsePhotoPath } from "./paths.js";

const caption = z.string().trim().min(1).max(240).optional();

/** Presentation only: these need the active chat timeline and are never MCP tools. */
export const assistantUiTools = {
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
