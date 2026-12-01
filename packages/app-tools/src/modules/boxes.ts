import { z } from "zod";
import { MAX_REVIEW_PAGE_SIZE, REVIEW_PAGE_SIZE } from "../reviewInstructions.js";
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
const photoPath = z
  .string()
  .max(600)
  .refine(
    (value) => parsePhotoPath(value) !== null,
    "Caminho de foto inválido.",
  )
  .describe(
    "Photo document path returned by boxes_list_photos or boxes_get_box.",
  );
const audioPath = z
  .string()
  .max(600)
  .refine(
    (value) => parseAudioPath(value) !== null,
    "Caminho de áudio inválido.",
  )
  .describe("Audio document path returned by boxes_list_audios.");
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
const exampleAudioPath = "moves/move-id/boxes/CX-001/audios/audio-id";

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
        "Lists boxes in a move without their items. For locating items use boxes_search; for details use boxes_get_box. Includes contributor user IDs (names are in move_get’s memberProfiles), fragile, and fragileNote.",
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
        "Gets a box with its items, box and item photos, parentBoxCode, childBoxes, and contributor user IDs. Contributor names are in move_get’s memberProfiles.",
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
        boxCode,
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
      }),
      {
        icon: "package",
        progressLabel: { pt: "Atualizando a caixa", en: "Updating the box" },
        title: "Update box",
        annotations: edit,
        result: "json",
        description:
          "Updates the box name, category, dimensions, parent box, destination room, fragile flag and note, or transport. Use boxes_change_box_code to give a car box the CR prefix or a nested box the CI prefix.",
        example: {
          ...exampleBox,
          fragile: true,
          fragileNote: "Contains glass",
        },
        run: (port, ctx, input): Promise<unknown> => port.updateBox(ctx, input),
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
    defineTool("remove_box", z.object({ moveId, boxCode }), {
      icon: "package",
      progressLabel: { pt: "Removendo a caixa", en: "Removing the box" },
      title: "Remove box",
      annotations: softDelete,
      result: "json",
      description:
        "Soft-deletes a box, hiding it and its items and photos from the app and MCP. Its code is not reused.",
      example: exampleBox,
      run: (port, ctx, input): Promise<unknown> => port.removeBox(ctx, input),
    }),
    defineTool(
      "add_item",
      z.object({
        moveId,
        boxCode,
        name: itemName.describe("Item name."),
        quantity: quantity.default(1),
        description: description.optional(),
      }),
      {
        icon: "list",
        progressLabel: { pt: "Adicionando o item", en: "Adding the item" },
        title: "Add item",
        annotations: {},
        result: "json",
        description:
          "Adds an item to a box. If an item with the same name already exists (ignoring case and accents), adds to its quantity.",
        example: { ...exampleBox, name: "Dinner plates", quantity: 4 },
        run: (port, ctx, input): Promise<unknown> => port.addItem(ctx, input),
      },
    ),
    defineTool(
      "update_item",
      z.object({
        moveId,
        boxCode,
        itemId,
        name: itemName.optional(),
        quantity: quantity.optional(),
        description: description.optional(),
      }),
      {
        icon: "list",
        progressLabel: { pt: "Atualizando o item", en: "Updating the item" },
        title: "Update item",
        annotations: edit,
        result: "json",
        description: "Updates the name, quantity, or description of an item.",
        example: { ...exampleItem, quantity: 6 },
        run: (port, ctx, input): Promise<unknown> =>
          port.updateItem(ctx, input),
      },
    ),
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
    defineTool(
      "list_photos",
      z
        .object({
          moveId,
          boxCode: boxCode.optional().describe("Filter by box."),
          itemId: itemId
            .optional()
            .describe("Filter by item (requires boxCode)."),
          onlyWithoutDescription: z
            .boolean()
            .default(false)
            .describe("Only photos without a description."),
        })
        .refine((input) => !input.itemId || input.boxCode, {
          message: "itemId exige boxCode.",
          path: ["itemId"],
        }),
      {
        icon: "image",
        progressLabel: { pt: "Listando fotos", en: "Listing photos" },
        title: "List photos",
        summarize: summarizeLists("photos"),
        annotations: read,
        result: "json",
        description:
          "Lists photos in a move with temporary image URLs. Filter by box, item, or missing description.",
        example: { ...exampleBox, onlyWithoutDescription: true },
        run: (port, ctx, input): Promise<unknown> =>
          port.listPhotos(ctx, input),
      },
    ),
    defineTool("get_photo_image", z.object({ path: photoPath }), {
      icon: "image",
      progressLabel: { pt: "Abrindo a foto", en: "Opening the photo" },
      title: "Get photo image",
      annotations: read,
      result: "image",
      description:
        "Returns the photo as an image block for clients that cannot open the URL.",
      example: { path: examplePhotoPath },
      run: (port, ctx, input): Promise<unknown> =>
        port.getPhotoImage(ctx, input),
    }),
    defineTool(
      "set_photo_description",
      z.object({ path: photoPath, description: description.min(1) }),
      {
        icon: "image",
        progressLabel: { pt: "Descrevendo a foto", en: "Describing the photo" },
        title: "Set photo description",
        annotations: edit,
        result: "json",
        description: "Saves a photo description and sets describedBy to ai.",
        example: {
          path: examplePhotoPath,
          description: "Four plates stacked in a box",
        },
        run: (port, ctx, input): Promise<unknown> =>
          port.setPhotoDescription(ctx, input),
      },
    ),
    defineTool(
      "set_photo_extracted_text",
      z.object({
        path: photoPath,
        text: z
          .string()
          .trim()
          .max(20000)
          .describe(
            "Text visible in the image (OCR). Use an empty string for no text.",
          ),
      }),
      {
        icon: "scan-text",
        progressLabel: { pt: "Salvando o texto da foto", en: "Saving photo text" },
        title: "Set photo extracted text",
        annotations: edit,
        result: "json",
        description:
          "Saves text read from a photo (OCR) and sets extractedBy to ai. Use an empty string when there is no visible text.",
        example: { path: examplePhotoPath, text: "FRAGILE" },
        run: (port, ctx, input): Promise<unknown> =>
          port.setPhotoExtractedText(ctx, input),
      },
    ),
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
      moveId,
      limit: z.number().int().min(1).max(MAX_REVIEW_PAGE_SIZE).optional().describe(`Boxes per page (default ${REVIEW_PAGE_SIZE}).`),
      cursor: boxCode.optional().describe("Pass nextCursor from the previous page; omit for the first page."),
      includeInstructions: z.boolean().optional().describe("Defaults to true. Pass false after reading the instructions."),
    }), {
      icon: "package",
      progressLabel: { pt: "Buscando caixas para revisar", en: "Finding boxes to review" },
      title: "List pending item reviews",
      summarize: summarizePendingReview,
      annotations: read,
      result: "json",
      description:
        "Lists a page of boxes ready for item review. Each box includes all items, photo descriptions, OCR and transcripts. Pass nextCursor to continue; an absent cursor ends pagination. Does not process media.",
      example: exampleMove,
      run: (port, ctx, input): Promise<unknown> =>
        port.listPendingReview(ctx, input),
    }),
    defineTool(
      "mark_box_ai_validated",
      z.object({
        moveId,
        boxCode,
        expectedContentChangedAt: z
          .string()
          .max(40)
          .nullable()
          .optional()
          .describe(
            "Pass the exact expectedContentChangedAt value returned by boxes_list_pending_review (including null). Rejects if the media version changed.",
          ),
      }),
      {
        icon: "package",
        progressLabel: { pt: "Concluindo a revisão", en: "Finishing the review" },
        title: "Mark box AI validated",
        annotations: edit,
        result: "json",
        description:
          "Marks a box item review as completed by AI (aiReview.status = validated). Supply expectedContentChangedAt to reject the update if the box content has since changed.",
        example: {
          ...exampleBox,
          expectedContentChangedAt: "2026-11-30T14:00:00.000Z",
        },
        run: (port, ctx, input): Promise<unknown> =>
          port.markBoxAiValidated(ctx, input),
      },
    ),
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
    defineTool("remove_photo", z.object({ path: photoPath }), {
      icon: "image",
      progressLabel: { pt: "Removendo a foto", en: "Removing the photo" },
      title: "Remove photo",
      annotations: softDelete,
      result: "json",
      description: "Soft-deletes a photo from a box or item.",
      example: { path: examplePhotoPath },
      run: (port, ctx, input): Promise<unknown> => port.removePhoto(ctx, input),
    }),
    defineTool(
      "list_audios",
      z.object({
        moveId,
        boxCode: boxCode.optional().describe("Filter by box."),
        onlyWithoutTranscript: z
          .boolean()
          .default(false)
          .describe("Only recordings without a transcript."),
      }),
      {
        icon: "mic",
        progressLabel: { pt: "Listando gravações", en: "Listing recordings" },
        title: "List audio recordings",
        summarize: summarizeLists("audios"),
        annotations: read,
        result: "json",
        description:
          "Lists audio recordings with temporary download URLs. Filter by box or missing transcript.",
        example: exampleBox,
        run: (port, ctx, input): Promise<unknown> =>
          port.listAudios(ctx, input),
      },
    ),
    defineTool(
      "get_audio",
      z.object({
        path: audioPath,
        includeContent: z
          .boolean()
          .default(false)
          .describe(
            "Includes base64 audio (up to 20 MB) in addition to the temporary URL.",
          ),
      }),
      {
        icon: "mic",
        progressLabel: { pt: "Abrindo o áudio", en: "Opening the recording" },
        title: "Get audio",
        annotations: read,
        result: "json",
        description:
          "Returns a recording with a temporary URL and, when includeContent is true, base64 audio for transcription.",
        example: { path: exampleAudioPath, includeContent: true },
        run: (port, ctx, input): Promise<unknown> => port.getAudio(ctx, input),
      },
    ),
    defineTool(
      "set_audio_transcript",
      z.object({
        path: audioPath,
        transcript: z.string().trim().min(1).max(20000),
      }),
      {
        icon: "mic",
        progressLabel: { pt: "Salvando a transcrição", en: "Saving the transcript" },
        title: "Set audio transcript",
        annotations: edit,
        result: "json",
        description: "Saves a transcript and sets transcribedBy to ai.",
        example: {
          path: exampleAudioPath,
          transcript: "Four dinner plates and two mugs.",
        },
        run: (port, ctx, input): Promise<unknown> =>
          port.setAudioTranscript(ctx, input),
      },
    ),
    defineTool("remove_audio", z.object({ path: audioPath }), {
      icon: "mic",
      progressLabel: { pt: "Removendo o áudio", en: "Removing the recording" },
      title: "Remove audio",
      annotations: softDelete,
      result: "json",
      description: "Soft-deletes an audio recording from its box.",
      example: { path: exampleAudioPath },
      run: (port, ctx, input): Promise<unknown> => port.removeAudio(ctx, input),
    }),
  ],
} as const;
