import { z } from "zod";
import { AppToolError } from "../errors.js";
import type { Box } from "../types.js";
import { MAX_REVIEW_ITEMS } from "../reviewInstructions.js";
import { defineTool, edit, read, softDelete } from "../declaration.js";
import { summarizeBox, summarizeBoxSearch, summarizeLists, summarizePendingReview } from "../toolSummaries.js";
import {
  BOX_CODE_PATTERN,
  BOX_PREFIXES,
  PHOTO_CONTENT_TYPES,
  parseAudioPath,
  parsePhotoPath,
} from "../paths.js";
import { BOX_TRANSPORTS, PENDING_KINDS } from "../types.js";
import { exampleMove, id, moveId } from "./shared.js";
import { BOX_SEARCH_DEFAULT_LIMIT, BOX_SEARCH_MAX_LIMIT } from "../boxesSearch.js";

const boxCode = z
  .string()
  .regex(
    BOX_CODE_PATTERN,
    "Código de caixa no formato CX-001 (prefixos CX, CR ou CI).",
  )
  .describe("Box code, e.g. CX-001 (CR-001 for car, CI-001 for nested box).");
const boxPrefix = z
  .enum(BOX_PREFIXES)
  .describe(
    "Box code prefix: CX for truck (default), CR for car, CI for a box inside another box.",
  );
const transport = z
  .enum(BOX_TRANSPORTS)
  .describe("Whether the box travels by truck or car.");
const itemId = id.describe("Item ID returned by boxes_get_box.");
const centimeters = z.number().positive().max(1000);
export const dimensionsSchema = z
  .object({ widthCm: centimeters, heightCm: centimeters, depthCm: centimeters })
  .describe("Outer dimensions in centimeters.");
const category = z
  .string()
  .trim()
  .max(80)
  .describe("Category or room, e.g. Kitchen.");
const boxName = z
  .string()
  .trim()
  .max(80)
  .describe(
    "Display name, e.g. Cookware. Use boxes_change_box_code to change the prefix.",
  );
const itemName = z.string().trim().min(1).max(120);
const quantity = z.number().int().min(1).max(9999);
const description = z.string().trim().max(2000);

const exampleBox = { ...exampleMove, boxCode: "CX-001" };
const exampleItem = { ...exampleBox, itemId: "item-id" };
const examplePhotoPath = "moves/move-id/boxes/CX-001/photos/photo-id";

export const boxesModule = {
  name: "boxes",
  title: "Boxes",
  tools: [
    defineTool("search", z.object({
      moveId,
      query: z.string().trim().min(1).max(500).describe("What to look for, in natural language."),
      limit: z.number().int().min(1).max(BOX_SEARCH_MAX_LIMIT).optional().describe(`Maximum hits; defaults to ${BOX_SEARCH_DEFAULT_LIMIT}.`),
    }), {
      title: "Search packed items",
      summarize: summarizeBoxSearch,
      icon: "search",
      progressLabel: { pt: "Buscando caixas", en: "Searching boxes" },
      annotations: read,
      result: "json",
      description:
        "Finds where something is packed by meaning across boxes, items, photo descriptions, OCR and audio transcripts. Returns mode (vector or text), fallbackReason when applicable, and ranked hits with box code, item name when known, source, snippet and score. Use boxes_get_box for more detail.",
      example: { ...exampleMove, query: "cabo para conectar o monitor", limit: 5 },
      run: (port, ctx, input): Promise<unknown> => port.searchBoxes(ctx, input),
    }),
    defineTool("list_boxes", z.object({ moveId }), {
      icon: "package",
      progressLabel: { pt: "Listando caixas", en: "Listing boxes" },
      title: "List boxes",
      summarize: summarizeLists("boxes"),
      annotations: read,
      result: "json",
      description:
        "Lists boxes in a move without their items. For locating items use boxes_search; for details use boxes_get_box. Includes contributor user IDs (names are in move_get’s memberProfiles), fragile, fragileNote, labeled and labeledAt (ISO timestamp or null).",
      example: exampleMove,
      run: (port, ctx, input): Promise<unknown> => port.listBoxes(ctx, input),
    }),
    defineTool("get_box", z.object({ moveId, boxCode }), {
      icon: "package",
      progressLabel: { pt: "Lendo a caixa", en: "Reading the box" },
      title: "Get box",
      summarize: summarizeBox,
      annotations: read,
      result: "json",
      description:
        "Gets a box with its items, box and item photos, parentBoxCode, childBoxes, labeled, labeledAt (ISO timestamp or null), and contributor user IDs. Contributor names are in move_get’s memberProfiles.",
      example: exampleBox,
      run: (port, ctx, input): Promise<unknown> => port.getBox(ctx, input),
    }),
    defineTool(
      "create_box",
      z.object({
        moveId,
        name: boxName.optional(),
        category: category.optional(),
        dimensions: dimensionsSchema.optional(),
        prefix: boxPrefix
          .optional()
          .describe(
            "Box prefix (CX by default). CR sets transport to car at creation.",
          ),
      }),
      {
        icon: "package",
        progressLabel: { pt: "Criando a caixa", en: "Creating the box" },
        title: "Create box",
        annotations: {},
        result: "json",
        description:
          "Creates the next box in a move. The server assigns a sequential code per prefix: CX-NNN (truck, default), CR-NNN (car), or CI-NNN (nested box).",
        example: { ...exampleMove, name: "Cookware", prefix: "CX" },
        run: (port, ctx, input): Promise<unknown> => port.createBox(ctx, input),
      },
    ),
    defineTool(
      "update_box",
      z.object({
        moveId,
        boxCode: boxCode.optional(),
        boxCodes: z.array(boxCode).min(1).max(100).optional().describe("1–100 box codes, instead of boxCode."),
        labeled: z.boolean().optional().describe("True records label status; false clears it."),
        name: boxName.optional(),
        category: category.optional(),
        dimensions: dimensionsSchema
          .nullable()
          .optional()
          .describe("Use null to clear the dimensions."),
        parentBoxCode: boxCode
          .nullable()
          .optional()
          .describe(
            "Parent box in the same move. Use null to unnest. Self-reference and cycles are not allowed.",
          ),
        destinationRoomId: z.string().trim().min(1).nullable().optional().describe(
          "Room ID in this move’s new home. Use null for the default room. Changing it clears automatic placement until the next time New home is opened; manual placement is kept.",
        ),
        fragile: z
          .boolean()
          .optional()
          .describe(
            "Marks the box as fragile so its label includes a fragile stamp.",
          ),
        fragileNote: z
          .string()
          .trim()
          .max(80)
          .nullable()
          .optional()
          .describe(
            'Short fragility note, e.g. "Contains glass". Use null or an empty string to clear it.',
          ),
        transport: transport
          .optional()
          .describe(
            "Whether the box travels by truck or car. Does not change the box code; use boxes_change_box_code for CR.",
          ),
      }).refine(({ boxCode, boxCodes }) => (boxCode === undefined) !== (boxCodes === undefined), {
        message: "Informe boxCode ou boxCodes, não ambos.",
      }),
      {
        icon: "package",
        progressLabel: { pt: "Atualizando caixas", en: "Updating boxes" },
        title: "Update box",
        annotations: edit,
        result: "json",
        description:
          "Updates only supplied fields on one box (boxCode) or up to 100 boxes (boxCodes). A batch returns updated boxes and per-box errors.",
        example: {
          ...exampleBox,
          fragile: true,
          fragileNote: "Contains glass",
        },
        async run(port, ctx, { boxCode, boxCodes, ...patch }): Promise<unknown> {
          if (boxCode !== undefined) return port.updateBox(ctx, { ...patch, boxCode });
          const updated: Box[] = [];
          const errors: { boxCode: string; code: string; message: string }[] = [];
          for (const code of new Set(boxCodes)) {
            try {
              updated.push(await port.updateBox(ctx, { ...patch, boxCode: code }));
            } catch (error) {
              errors.push(error instanceof AppToolError
                ? { boxCode: code, code: error.code, message: error.message }
                : { boxCode: code, code: "internal_error", message: "Não foi possível atualizar a caixa." });
            }
          }
          return { updated, errors };
        },
      },
    ),
    defineTool(
      "change_box_code",
      z.object({
        moveId,
        boxCode,
        prefix: boxPrefix.describe(
          "New prefix (different from the current one): CX for truck, CR for car, CI for nested.",
        ),
      }),
      {
        icon: "tag",
        progressLabel: { pt: "Trocando o código da caixa", en: "Changing the box code" },
        title: "Change box code",
        annotations: { idempotentHint: true },
        result: "json",
        description:
          "Changes the box prefix (CX for truck, CR for car, CI for nested box). Assigns the next code, copies items, photos, and audio, updates child boxes and the truck plan, and marks the old code with renamedTo. Repeating an interrupted request resumes it. Returns the new box with renamedFrom.",
        example: { ...exampleBox, prefix: "CR" },
        run: (port, ctx, input): Promise<unknown> =>
          port.changeBoxCode(ctx, input),
      },
    ),
    defineTool("upsert_item", z.object({
      moveId, boxCode, id: itemId.optional(), name: itemName.optional(),
      quantity: quantity.optional(), description: description.optional(),
    }).refine(({ id, name }) => id !== undefined || name !== undefined, "Informe name ao adicionar um item."), {
      icon: "list",
      progressLabel: { pt: "Salvando o item", en: "Saving the item" },
      title: "Upsert item", annotations: {}, result: "json",
      description: "With id, updates only supplied fields. Without id, adds an item (quantity defaults to 1) or adds to the quantity of a normalized matching name.",
      example: { ...exampleBox, name: "Dinner plates", quantity: 4 },
      run: (port, ctx, input): Promise<unknown> => port.upsertItem(ctx, input),
    }),
    defineTool("remove_item", z.object({ moveId, boxCode, itemId }), {
      icon: "list",
      progressLabel: { pt: "Removendo o item", en: "Removing the item" },
      title: "Remove item",
      annotations: softDelete,
      result: "json",
      description: "Soft-deletes an item and hides its photos.",
      example: exampleItem,
      run: (port, ctx, input): Promise<unknown> => port.removeItem(ctx, input),
    }),
    defineTool("list_media", z.object({
      moveId, type: z.enum(["photo", "audio", "all"]).default("all"),
      boxCode: boxCode.optional(), itemId: itemId.optional(),
      onlyWithoutDescription: z.boolean().default(false),
      onlyWithoutTranscript: z.boolean().default(false),
    }).refine(({ type, boxCode, itemId }) => !itemId || (boxCode && type !== "audio"),
      "itemId exige boxCode e só se aplica a fotos."), {
      icon: "image", progressLabel: { pt: "Listando mídias", en: "Listing media" },
      title: "List media", annotations: read, result: "json",
      summarize: summarizeLists("photos", "audios"),
      description: "Lists photos and/or audio with temporary download URLs. Filter by box, item (photos only), missing description, or missing transcript.",
      example: { ...exampleBox, type: "all" },
      run: (port, ctx, input): Promise<unknown> => port.listMedia(ctx, input),
    }),
    defineTool("get_media", z.object({
      type: z.enum(["photo", "audio"]),
      path: z.string().max(600).describe("Exact media document path returned by boxes_search or boxes_list_media."),
      includeContent: z.boolean().default(false).describe("Also return photo pixels or base64 audio."),
    }).refine(({ type, path }) => type === "photo" ? Boolean(parsePhotoPath(path)) : Boolean(parseAudioPath(path)), "O caminho não corresponde ao tipo de mídia."), {
      icon: "image", progressLabel: { pt: "Abrindo mídia", en: "Opening media" },
      title: "Get media", annotations: read, result: "media",
      description: "Returns photo or audio metadata and a temporary download URL. With includeContent true, adds an image block for photos or base64 for audio.",
      example: { type: "photo", path: examplePhotoPath, includeContent: true },
      run: (port, ctx, input): Promise<unknown> => port.getMedia(ctx, input),
    }),
    defineTool("set_media_text", z.object({
      mediaType: z.enum(["photo", "audio"]),
      field: z.enum(["description", "extractedText", "transcript"]),
      path: z.string().max(600),
      text: z.string().trim().max(20000),
    }).refine(({ mediaType, field, path, text }) => mediaType === "photo"
      ? Boolean(parsePhotoPath(path)) && (field === "extractedText" || (field === "description" && text.length > 0 && text.length <= 2000))
      : Boolean(parseAudioPath(path)) && field === "transcript" && text.length > 0,
      "Combinação inválida de tipo, campo, caminho ou texto."), {
      icon: "scan-text", progressLabel: { pt: "Salvando texto da mídia", en: "Saving media text" },
      title: "Set media text", annotations: edit, result: "json",
      description: "Saves a photo description, photo OCR (extractedText; empty means no text), or audio transcript. Records AI/MCP provenance.",
      example: { mediaType: "photo", field: "extractedText", path: examplePhotoPath, text: "FRAGILE" },
      run: (port, ctx, input): Promise<unknown> => port.setMediaText(ctx, input),
    }),
    defineTool(
      "list_pending_media",
      z.object({
        moveId,
        kinds: z
          .array(z.enum(PENDING_KINDS))
          .min(1)
          .optional()
          .describe(
            "Pending work to find. Defaults to all kinds: photo_description, photo_text, and audio_transcript.",
          ),
      }),
      {
        icon: "list",
        progressLabel: { pt: "Buscando mídias pendentes", en: "Finding pending media" },
        title: "List pending media",
        summarize: summarizeLists("pending"),
        annotations: read,
        result: "json",
        description:
          "Finds missing photo descriptions, OCR text, and audio transcripts across the entire move. Returns the document path, box, item, missing fields, and temporary URL for each entry.",
        example: { ...exampleMove, kinds: ["photo_text"] },
        run: (port, ctx, input): Promise<unknown> =>
          port.listPendingMedia(ctx, input),
      },
    ),
    defineTool("list_pending_review", z.object({
      moveId, boxCode: boxCode.optional().describe("Only review this specific box if supplied."),
      includeInstructions: z.boolean().optional().describe("Defaults to true. Pass false after reading the instructions."),
    }), {
      icon: "package", progressLabel: { pt: "Buscando caixa para revisar", en: "Finding a box to review" },
      title: "List pending item reviews", summarize: summarizePendingReview, annotations: read, result: "json",
      description: "Returns one ready box with its complete item and media evidence and hasMore. Finish it via boxes_mark_reviewed, then call again for the next box.",
      example: exampleMove,
      run: (port, ctx, input): Promise<unknown> => port.listPendingReview(ctx, input),
    }),
    defineTool("mark_reviewed", z.object({
      moveId, boxCode,
      expectedContentChangedAt: z.string().max(40).nullable().describe("Use the exact version in the evidence, or null if absent."),
      items: z.array(z.object({ id: itemId.optional(), name: itemName, quantity, description: description.optional() }))
        .min(1).max(MAX_REVIEW_ITEMS).describe("All reviewed items together. Preserve IDs of existing items; use final quantities."),
    }), {
      icon: "check", progressLabel: { pt: "Salvando a revisão da caixa", en: "Saving the box review" },
      title: "Mark box reviewed", summarize: summarizeLists("items"), annotations: edit, result: "json",
      description: "Upserts reviewed items and marks one box reviewed in one transaction. Quantities are absolute. Does not remove omitted items.",
      example: { ...exampleBox, expectedContentChangedAt: null, items: [{ name: "Dinner plate", quantity: 4 }] },
      run: (port, ctx, input): Promise<unknown> => port.markReviewed(ctx, input),
    }),
    defineTool(
      "upload_photo",
      z.object({
        moveId,
        boxCode,
        itemId: itemId
          .optional()
          .describe(
            "If supplied, attaches the photo to the item instead of to the box.",
          ),
        base64: z
          .string()
          .min(1)
          .max(14_000_000)
          .describe("Base64-encoded image content (up to 10 MB)."),
        contentType: z.enum(PHOTO_CONTENT_TYPES),
        description: description
          .optional()
          .describe("AI-generated description (describedBy = ai)."),
      }),
      {
        icon: "image",
        progressLabel: { pt: "Enviando a foto", en: "Uploading the photo" },
        title: "Upload photo",
        annotations: {},
        result: "json",
        description: "Uploads a base64 image to a box or an item.",
        example: {
          ...exampleBox,
          base64:
            "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=",
          contentType: "image/png",
        },
        run: (port, ctx, input): Promise<unknown> =>
          port.uploadPhoto(ctx, input),
      },
    ),
  ],
} as const;
