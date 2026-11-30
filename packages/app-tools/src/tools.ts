import { z } from 'zod';
import { materialCategories } from '@nossa-mudanca/materials';
import { modelKeySchema, modelOwnerSchema, personalModelSchema, registeredMaterialIdSchema } from '@nossa-mudanca/planner-core';
import { FURNITURE_KINDS, FURNITURE_TRANSPORTS, ROOM_KINDS } from '@nossa-mudanca/planner-core';
import { BOX_CODE_PATTERN, BOX_PREFIXES, PHOTO_CONTENT_TYPES, parseAudioPath, parsePhotoPath } from './paths.js';
import type { AppToolsPort, ToolContext } from './port.js';
import { TRUCK_PRESET_IDS } from './truck.js';
import { BOX_TRANSPORTS, PENDING_KINDS } from './types.js';

const id = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/, 'Identificador inválido.');
const moveId = id.describe('Move ID returned by list_moves.');
const boxCode = z
  .string()
  .regex(BOX_CODE_PATTERN, 'Código de caixa no formato CX-001 (prefixos CX, CR ou CI).')
  .describe('Box code, e.g. CX-001 (CR-001 for car, CI-001 for nested box).');
const boxPrefix = z
  .enum(BOX_PREFIXES)
  .describe('Box code prefix: CX for truck (default), CR for car, CI for a box inside another box.');
const transport = z.enum(BOX_TRANSPORTS).describe('Whether the box travels by truck or car.');
const itemId = id.describe('Item ID returned by get_box.');
const roomId = id.describe('Room ID returned by get_apartment_plan.');
const furnitureId = id.describe('Furniture ID returned by get_apartment_plan.');
const photoPath = z
  .string()
  .max(600)
  .refine((value) => parsePhotoPath(value) !== null, 'Caminho de foto inválido.')
  .describe('Photo document path returned by list_photos or get_box.');
const audioPath = z
  .string()
  .max(600)
  .refine((value) => parseAudioPath(value) !== null, 'Caminho de áudio inválido.')
  .describe('Audio document path returned by list_audios.');
const centimeters = z.number().positive().max(1000);
export const dimensionsSchema = z
  .object({ widthCm: centimeters, heightCm: centimeters, depthCm: centimeters })
  .describe('Outer dimensions in centimeters.');
const category = z.string().trim().max(80).describe('Category or room, e.g. Kitchen.');
const boxName = z.string().trim().max(80).describe('Display name, e.g. Cookware. Use change_box_code to change the prefix.');
const itemName = z.string().trim().min(1).max(120);
const quantity = z.number().int().min(1).max(9999);
const description = z.string().trim().max(2000);
const notes = z.string().trim().max(4000).describe('Free-form notes about the move.');
const location = z
  .object({
    address: z.string().trim().max(300).optional(),
    scheduledAt: z.string().trim().max(40).optional().describe('Local date and time, e.g. 2026-11-30T09:00. An empty string clears it.'),
  })
  .describe('Address and scheduled time. Only supplied fields change.');
const meters = (max: number) => z.number().positive().max(max);
const coordinate = z.number().min(-1000).max(1000);
const roomFields = {
  name: z.string().trim().min(1).max(80),
  kind: z.enum(ROOM_KINDS),
  x: coordinate.describe('Top-left corner on the plan (meters).'),
  y: coordinate.describe('Top-left corner on the plan (meters, y increases downward).'),
  width: meters(100).describe('Width in meters.'),
  depth: meters(100).describe('Depth in meters.'),
};
const furnitureFields = {
  name: z.string().trim().min(1).max(120),
  kind: z.enum(FURNITURE_KINDS),
  w: meters(20).describe('Width in meters.'),
  d: meters(20).describe('Depth in meters.'),
  h: meters(20).describe('Height in meters.'),
  x: coordinate.describe('Center on the plan (meters).'),
  z: coordinate.describe('Center on the plan (meters, corresponds to the plan’s y axis).'),
  rotation: z.number().min(-360).max(360).describe('Rotation in degrees around the vertical axis.'),
  transport: z.enum(FURNITURE_TRANSPORTS).describe('Furniture transport: none, truck, or car.'),
  goesInTruck: z.boolean().describe('Legacy field. Prefer transport, which takes precedence when supplied.'),
  modelId: modelKeySchema.describe('Model slug from list_models.'),
  modelOwner: modelOwnerSchema,
  materialId: registeredMaterialIdSchema,
  materialOverrides: z.array(z.object({ slot: id, materialId: registeredMaterialIdSchema })).max(64).describe('Materials by slot. Replaces the previous list.'),
  weightKg: z.number().nonnegative().max(2000),
  elevation: z.number().nonnegative().max(20).describe('Height of the base above the floor, in meters.'),
  color: z.string().trim().max(40),
  notes: z.string().trim().max(2000),
};
const truckSize = z
  .object({ length: meters(20), width: meters(5), height: meters(5) })
  .describe('Interior truck cargo area dimensions in meters.');
const boxCm = z.number().positive().max(300);

export const schemas = {
  list_materials: z.object({
    category: z
      .enum(materialCategories)
      .optional()
      .describe('Filter by material category.'),
  }),
  get_material: z.object({ materialId: registeredMaterialIdSchema }),
  list_models: z.object({}),
  create_model: z.object({
    model: personalModelSchema.describe('Personal model to create.'),
  }),
  update_model: z.object({
    modelId: modelKeySchema.describe(
      'Your personal model document ID (id in list_models).',
    ),
    model: personalModelSchema.describe('Full replacement definition.'),
  }),
  list_moves: z.object({}),
  create_move: z.object({
    name: z.string().trim().min(1).max(120),
    origin: location.optional(),
    destination: location.optional(),
    notes: notes.optional(),
  }),
  update_move: z.object({
    moveId,
    name: z.string().trim().min(1).max(120).optional(),
    origin: location.optional(),
    destination: location.optional(),
    notes: notes.optional(),
  }),
  list_boxes: z.object({ moveId }),
  get_box: z.object({ moveId, boxCode }),
  create_box: z.object({
    moveId,
    name: boxName.optional(),
    category: category.optional(),
    dimensions: dimensionsSchema.optional(),
    prefix: boxPrefix.optional().describe('Box prefix (CX by default). CR sets transport to car at creation.'),
  }),
  update_box: z.object({
    moveId,
    boxCode,
    name: boxName.optional(),
    category: category.optional(),
    dimensions: dimensionsSchema.nullable().optional().describe('Use null to clear the dimensions.'),
    parentBoxCode: boxCode
      .nullable()
      .optional()
      .describe('Parent box in the same move. Use null to unnest. Self-reference and cycles are not allowed.'),
    fragile: z.boolean().optional().describe('Marks the box as fragile so its label includes a fragile stamp.'),
    fragileNote: z
      .string()
      .trim()
      .max(80)
      .nullable()
      .optional()
      .describe('Short fragility note, e.g. "Contains glass". Use null or an empty string to clear it.'),
    transport: transport
      .optional()
      .describe('Whether the box travels by truck or car. Does not change the box code; use change_box_code for CR.'),
  }),
  change_box_code: z.object({
    moveId,
    boxCode,
    prefix: boxPrefix.describe('New prefix (different from the current one): CX for truck, CR for car, CI for nested.'),
  }),
  remove_box: z.object({ moveId, boxCode }),
  add_item: z.object({
    moveId,
    boxCode,
    name: itemName.describe('Item name.'),
    quantity: quantity.default(1),
    description: description.optional(),
  }),
  update_item: z.object({
    moveId,
    boxCode,
    itemId,
    name: itemName.optional(),
    quantity: quantity.optional(),
    description: description.optional(),
  }),
  remove_item: z.object({ moveId, boxCode, itemId }),
  list_photos: z
    .object({
      moveId,
      boxCode: boxCode.optional().describe('Filter by box.'),
      itemId: itemId.optional().describe('Filter by item (requires boxCode).'),
      onlyWithoutDescription: z.boolean().default(false).describe('Only photos without a description.'),
    })
    .refine((input) => !input.itemId || input.boxCode, { message: 'itemId exige boxCode.', path: ['itemId'] }),
  get_photo_image: z.object({ path: photoPath }),
  set_photo_description: z.object({ path: photoPath, description: description.min(1) }),
  set_photo_extracted_text: z.object({
    path: photoPath,
    text: z.string().trim().max(20000).describe('Text visible in the image (OCR). Use an empty string for no text.'),
  }),
  list_pending_media: z.object({
    moveId,
    kinds: z
      .array(z.enum(PENDING_KINDS))
      .min(1)
      .optional()
      .describe('Pending work to find. Defaults to all kinds: photo_description, photo_text, and audio_transcript.'),
  }),
  get_move_overview: z.object({ moveId }),
  list_boxes_needing_review: z.object({ moveId }),
  mark_box_ai_validated: z.object({
    moveId,
    boxCode,
    expectedContentChangedAt: z
      .string()
      .max(40)
      .optional()
      .describe('aiReview.contentChangedAt returned by list_boxes_needing_review. Rejects the operation if the box changed since then.'),
  }),
  upload_photo: z.object({
    moveId,
    boxCode,
    itemId: itemId.optional().describe('If supplied, attaches the photo to the item instead of to the box.'),
    base64: z.string().min(1).max(14_000_000).describe('Base64-encoded image content (up to 10 MB).'),
    contentType: z.enum(PHOTO_CONTENT_TYPES),
    description: description.optional().describe('AI-generated description (describedBy = ai).'),
  }),
  remove_photo: z.object({ path: photoPath }),
  list_audios: z.object({
    moveId,
    boxCode: boxCode.optional().describe('Filter by box.'),
    onlyWithoutTranscript: z.boolean().default(false).describe('Only recordings without a transcript.'),
  }),
  get_audio: z.object({
    path: audioPath,
    includeContent: z.boolean().default(false).describe('Includes base64 audio (up to 20 MB) in addition to the temporary URL.'),
  }),
  set_audio_transcript: z.object({ path: audioPath, transcript: z.string().trim().min(1).max(20000) }),
  remove_audio: z.object({ path: audioPath }),
  get_apartment_plan: z.object({ moveId }),
  search_furniture: z.object({ moveId, query: z.string().trim().min(1).max(200) }),
  add_room: z.object({ moveId, ...roomFields }),
  update_room: z.object({
    moveId,
    roomId,
    name: roomFields.name.optional(),
    kind: roomFields.kind.optional(),
    x: roomFields.x.optional(),
    y: roomFields.y.optional(),
    width: roomFields.width.optional(),
    depth: roomFields.depth.optional(),
    enabled: z.boolean().optional(),
  }),
  add_furniture: z.object({
    moveId,
    name: furnitureFields.name,
    kind: furnitureFields.kind.default('furniture'),
    w: furnitureFields.w,
    d: furnitureFields.d,
    h: furnitureFields.h,
    roomId: roomId.optional().describe('Room for the furniture. If x and z are omitted, places it at the room center.'),
    x: furnitureFields.x.optional(),
    z: furnitureFields.z.optional(),
    rotation: furnitureFields.rotation.default(0),
    transport: furnitureFields.transport.optional(),
    goesInTruck: furnitureFields.goesInTruck.optional(),
    modelId: furnitureFields.modelId.optional(),
    modelOwner: furnitureFields.modelOwner.optional(),
    materialId: furnitureFields.materialId.optional(),
    materialOverrides: furnitureFields.materialOverrides.optional(),
    weightKg: furnitureFields.weightKg.optional(),
    elevation: furnitureFields.elevation.optional(),
    color: furnitureFields.color.optional(),
    notes: furnitureFields.notes.optional(),
  }),
  update_furniture: z.object({
    moveId,
    furnitureId,
    name: furnitureFields.name.optional(),
    kind: furnitureFields.kind.optional(),
    w: furnitureFields.w.optional(),
    d: furnitureFields.d.optional(),
    h: furnitureFields.h.optional(),
    roomId: roomId.nullable().optional().describe('Use null to remove the furniture from the room.'),
    x: furnitureFields.x.optional(),
    z: furnitureFields.z.optional(),
    rotation: furnitureFields.rotation.optional(),
    transport: furnitureFields.transport.optional(),
    goesInTruck: furnitureFields.goesInTruck.optional(),
    modelId: furnitureFields.modelId.nullable().optional().describe('Use null to clear the model.'),
    modelOwner: furnitureFields.modelOwner.nullable().optional().describe('Use null or default for standard models.'),
    materialId: furnitureFields.materialId.nullable().optional().describe('Use null to clear the default material.'),
    materialOverrides: furnitureFields.materialOverrides.nullable().optional().describe('Use null to clear all slot materials.'),
    weightKg: furnitureFields.weightKg.optional(),
    elevation: furnitureFields.elevation.optional(),
    color: furnitureFields.color.optional(),
    notes: furnitureFields.notes.optional(),
  }),
  remove_furniture: z.object({ moveId, furnitureId }),
  get_truck_plan: z.object({ moveId }),
  update_truck_config: z
    .object({
      moveId,
      preset: z.enum(TRUCK_PRESET_IDS).optional().describe('Preset cargo area size. Ignored if truck is supplied.'),
      truck: truckSize.optional(),
      defaultBoxCm: z
        .object({ width: boxCm, height: boxCm, depth: boxCm })
        .optional()
        .describe('Default dimensions in centimeters for boxes without dimensions.'),
    })
    .refine((input) => input.preset || input.truck || input.defaultBoxCm, 'Informe preset, truck ou defaultBoxCm.'),
} as const;

export type ToolName = keyof typeof schemas;
export type ToolInput<N extends ToolName> = z.output<(typeof schemas)[N]>;

export interface ToolAnnotations {
  readOnlyHint?: boolean;
  destructiveHint?: boolean;
  idempotentHint?: boolean;
}

/** Declaração de uma ferramenta: metadados + schema + como chamar a porta. */
export interface AppToolDefinition<N extends ToolName = ToolName> {
  name: N;
  title: string;
  description: string;
  /** Valid sample input for documentation only. Never used to execute the tool. */
  example: z.input<(typeof schemas)[NoInfer<N>]>;
  input: (typeof schemas)[N];
  annotations: ToolAnnotations;
  /** 'image' devolve um bloco de imagem; 'json' devolve o resultado serializado. */
  result: 'json' | 'image';
  run(port: AppToolsPort, ctx: ToolContext, input: ToolInput<N>): Promise<unknown>;
}

const define = <N extends ToolName>(definition: AppToolDefinition<N>) => definition;
const read: ToolAnnotations = { readOnlyHint: true };
const edit: ToolAnnotations = { idempotentHint: true };
/** Remoções são lógicas (deletedAt/deletedBy), mas somem das listagens do app e do MCP. */
const softDelete: ToolAnnotations = { destructiveHint: true, idempotentHint: true };

const exampleMove = { moveId: 'move-id' };
const exampleBox = { ...exampleMove, boxCode: 'CX-001' };
const exampleItem = { ...exampleBox, itemId: 'item-id' };
const examplePhotoPath = 'moves/move-id/boxes/CX-001/photos/photo-id';
const exampleAudioPath = 'moves/move-id/boxes/CX-001/audios/audio-id';

const exampleModel = {
  name: 'Storage bin',
  defaultDims: { w: 0.4, d: 0.3, h: 0.2 },
  materialSlots: [
    { slot: 'body', materialId: 'matte-plastic', color: '#558899' },
  ],
  parts: [
    {
      slot: 'body',
      center: [0, 0.5, 0] as const,
      size: { width: 1, height: 1, depth: 1 },
    },
  ],
};
export const appTools = [
  define({
    name: 'list_materials',
    title: 'List materials',
    annotations: read,
    result: 'json',
    input: schemas.list_materials,
    description:
      'Lists versioned PBR materials, optionally filtered by category. Tintable materials accept an RGB color.',
    example: { category: 'wood' },
    run: (port, ctx, input) => port.listMaterials(ctx, input),
  }),
  define({
    name: 'get_material',
    title: 'Get material',
    annotations: read,
    result: 'json',
    input: schemas.get_material,
    description:
      'Returns physical parameters and texture maps for a registered material.',
    example: { materialId: 'cardboard' },
    run: (port, ctx, input) => port.getMaterial(ctx, input),
  }),
  define({
    name: 'list_models',
    title: 'List models',
    annotations: read,
    result: 'json',
    input: schemas.list_models,
    description:
      'Lists standard models and personal models owned by the authenticated user. Use the id as modelId and pass modelOwner for personal models.',
    example: {},
    run: (port, ctx) => port.listModels(ctx),
  }),
  define({
    name: 'create_model',
    title: 'Create model',
    annotations: {},
    result: 'json',
    input: schemas.create_model,
    description:
      'Creates a personal procedural or GLB model for the authenticated user. Use registered materials for all slots.',
    example: { model: exampleModel },
    run: (port, ctx, input) => port.createModel(ctx, input),
  }),
  define({
    name: 'update_model',
    title: 'Update model',
    annotations: edit,
    result: 'json',
    input: schemas.update_model,
    description:
      'Replaces the full definition of an existing personal model. Standard models cannot be edited.',
    example: { modelId: 'storage-bin', model: exampleModel },
    run: (port, ctx, input) => port.updateModel(ctx, input),
  }),
  define({ name: 'list_moves', title: 'List moves', annotations: read, result: 'json', input: schemas.list_moves,
    description: 'Lists moves the authenticated user belongs to.',
    example: {},
    run: (port, ctx) => port.listMoves(ctx) }),
  define({ name: 'create_move', title: 'Create move', annotations: {}, result: 'json', input: schemas.create_move,
    description: 'Creates a move and adds the authenticated user as a member and creator. Moves cannot be deleted.',
    example: { name: 'Summer move' },
    run: (port, ctx, input) => port.createMove(ctx, input) }),
  define({ name: 'update_move', title: 'Update move', annotations: edit, result: 'json', input: schemas.update_move,
    description: 'Updates the move name, origin and destination (address and time), or notes. Only supplied fields change.',
    example: { ...exampleMove, notes: 'Reserve the service elevator' },
    run: (port, ctx, input) => port.updateMove(ctx, input) }),
  define({ name: 'list_boxes', title: 'List boxes', annotations: read, result: 'json', input: schemas.list_boxes,
    description: 'Lists boxes in a move without their items. Use get_box for details. Includes contributor user IDs (names are in the move’s memberProfiles), fragile, and fragileNote.',
    example: exampleMove,
    run: (port, ctx, input) => port.listBoxes(ctx, input) }),
  define({ name: 'get_box', title: 'Get box', annotations: read, result: 'json', input: schemas.get_box,
    description: 'Gets a box with its items, box and item photos, parentBoxCode, childBoxes, and contributor user IDs. Contributor names are in the move’s memberProfiles.',
    example: exampleBox,
    run: (port, ctx, input) => port.getBox(ctx, input) }),
  define({ name: 'create_box', title: 'Create box', annotations: {}, result: 'json', input: schemas.create_box,
    description: 'Creates the next box in a move. The server assigns a sequential code per prefix: CX-NNN (truck, default), CR-NNN (car), or CI-NNN (nested box).',
    example: { ...exampleMove, name: 'Cookware', prefix: 'CX' },
    run: (port, ctx, input) => port.createBox(ctx, input) }),
  define({ name: 'update_box', title: 'Update box', annotations: edit, result: 'json', input: schemas.update_box,
    description: 'Updates the box name, category, dimensions, parent box, fragile flag and note, or transport. Use change_box_code to give a car box the CR prefix or a nested box the CI prefix.',
    example: { ...exampleBox, fragile: true, fragileNote: 'Contains glass' },
    run: (port, ctx, input) => port.updateBox(ctx, input) }),
  define({ name: 'change_box_code', title: 'Change box code', annotations: { idempotentHint: true }, result: 'json', input: schemas.change_box_code,
    description: 'Changes the box prefix (CX for truck, CR for car, CI for nested box). Assigns the next code, copies items, photos, and audio, updates child boxes and the truck plan, and marks the old code with renamedTo. Repeating an interrupted request resumes it. Returns the new box with renamedFrom.',
    example: { ...exampleBox, prefix: 'CR' },
    run: (port, ctx, input) => port.changeBoxCode(ctx, input) }),
  define({ name: 'remove_box', title: 'Remove box', annotations: softDelete, result: 'json', input: schemas.remove_box,
    description: 'Soft-deletes a box, hiding it and its items and photos from the app and MCP. Its code is not reused.',
    example: exampleBox,
    run: (port, ctx, input) => port.removeBox(ctx, input) }),
  define({ name: 'add_item', title: 'Add item', annotations: {}, result: 'json', input: schemas.add_item,
    description: 'Adds an item to a box. If an item with the same name already exists (ignoring case and accents), adds to its quantity.',
    example: { ...exampleBox, name: 'Dinner plates', quantity: 4 },
    run: (port, ctx, input) => port.addItem(ctx, input) }),
  define({ name: 'update_item', title: 'Update item', annotations: edit, result: 'json', input: schemas.update_item,
    description: 'Updates the name, quantity, or description of an item.',
    example: { ...exampleItem, quantity: 6 },
    run: (port, ctx, input) => port.updateItem(ctx, input) }),
  define({ name: 'remove_item', title: 'Remove item', annotations: softDelete, result: 'json', input: schemas.remove_item,
    description: 'Soft-deletes an item and hides its photos.',
    example: exampleItem,
    run: (port, ctx, input) => port.removeItem(ctx, input) }),
  define({ name: 'list_photos', title: 'List photos', annotations: read, result: 'json', input: schemas.list_photos,
    description: 'Lists photos in a move with temporary image URLs. Filter by box, item, or missing description.',
    example: { ...exampleBox, onlyWithoutDescription: true },
    run: (port, ctx, input) => port.listPhotos(ctx, input) }),
  define({ name: 'get_photo_image', title: 'Get photo image', annotations: read, result: 'image', input: schemas.get_photo_image,
    description: 'Returns the photo as an image block for clients that cannot open the URL.',
    example: { path: examplePhotoPath },
    run: (port, ctx, input) => port.getPhotoImage(ctx, input) }),
  define({ name: 'set_photo_description', title: 'Set photo description', annotations: edit, result: 'json', input: schemas.set_photo_description,
    description: 'Saves a photo description and sets describedBy to ai.',
    example: { path: examplePhotoPath, description: 'Four plates stacked in a box' },
    run: (port, ctx, input) => port.setPhotoDescription(ctx, input) }),
  define({ name: 'set_photo_extracted_text', title: 'Set photo extracted text', annotations: edit, result: 'json', input: schemas.set_photo_extracted_text,
    description: 'Saves text read from a photo (OCR) and sets extractedBy to ai. Use an empty string when there is no visible text.',
    example: { path: examplePhotoPath, text: 'FRAGILE' },
    run: (port, ctx, input) => port.setPhotoExtractedText(ctx, input) }),
  define({ name: 'list_pending_media', title: 'List pending media', annotations: read, result: 'json', input: schemas.list_pending_media,
    description: 'Finds missing photo descriptions, OCR text, and audio transcripts across the entire move. Returns the document path, box, item, missing fields, and temporary URL for each entry.',
    example: { ...exampleMove, kinds: ['photo_text'] },
    run: (port, ctx, input) => port.listPendingMedia(ctx, input) }),
  define({ name: 'get_move_overview', title: 'Get move overview', annotations: read, result: 'json', input: schemas.get_move_overview,
    description: 'Summarizes the move, including boxes and items, contributors, timestamps, photo and audio counts, pending AI work, floor plan, and truck.',
    example: exampleMove,
    run: (port, ctx, input) => port.getMoveOverview(ctx, input) }),
  define({ name: 'list_boxes_needing_review', title: 'List boxes needing review', annotations: read, result: 'json', input: schemas.list_boxes_needing_review,
    description: 'Lists boxes whose items need review after media changed. Includes current items, audio transcripts, photo descriptions, and OCR text.',
    example: exampleMove,
    run: (port, ctx, input) => port.listBoxesNeedingReview(ctx, input) }),
  define({ name: 'mark_box_ai_validated', title: 'Mark box AI validated', annotations: edit, result: 'json', input: schemas.mark_box_ai_validated,
    description: 'Marks a box item review as completed by AI (aiReview.status = validated). Supply expectedContentChangedAt to reject the update if the box content has since changed.',
    example: { ...exampleBox, expectedContentChangedAt: '2026-11-30T14:00:00.000Z' },
    run: (port, ctx, input) => port.markBoxAiValidated(ctx, input) }),
  define({ name: 'upload_photo', title: 'Upload photo', annotations: {}, result: 'json', input: schemas.upload_photo,
    description: 'Uploads a base64 image to a box or an item.',
    example: { ...exampleBox, base64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jP1sAAAAASUVORK5CYII=', contentType: 'image/png' },
    run: (port, ctx, input) => port.uploadPhoto(ctx, input) }),
  define({ name: 'remove_photo', title: 'Remove photo', annotations: softDelete, result: 'json', input: schemas.remove_photo,
    description: 'Soft-deletes a photo from a box or item.',
    example: { path: examplePhotoPath },
    run: (port, ctx, input) => port.removePhoto(ctx, input) }),
  define({ name: 'list_audios', title: 'List audio recordings', annotations: read, result: 'json', input: schemas.list_audios,
    description: 'Lists audio recordings with temporary download URLs. Filter by box or missing transcript.',
    example: exampleBox,
    run: (port, ctx, input) => port.listAudios(ctx, input) }),
  define({ name: 'get_audio', title: 'Get audio', annotations: read, result: 'json', input: schemas.get_audio,
    description: 'Returns a recording with a temporary URL and, when includeContent is true, base64 audio for transcription.',
    example: { path: exampleAudioPath, includeContent: true },
    run: (port, ctx, input) => port.getAudio(ctx, input) }),
  define({ name: 'set_audio_transcript', title: 'Set audio transcript', annotations: edit, result: 'json', input: schemas.set_audio_transcript,
    description: 'Saves a transcript and sets transcribedBy to ai.',
    example: { path: exampleAudioPath, transcript: 'Four dinner plates and two mugs.' },
    run: (port, ctx, input) => port.setAudioTranscript(ctx, input) }),
  define({ name: 'remove_audio', title: 'Remove audio', annotations: softDelete, result: 'json', input: schemas.remove_audio,
    description: 'Soft-deletes an audio recording from its box.',
    example: { path: exampleAudioPath },
    run: (port, ctx, input) => port.removeAudio(ctx, input) }),
  define({ name: 'get_apartment_plan', title: 'Get apartment plan', annotations: read, result: 'json', input: schemas.get_apartment_plan,
    description: 'Gets the destination apartment plan: rooms (without detailed geometry) and furniture with room names, dimensions in centimeters, transport, and appearance.',
    example: exampleMove,
    run: (port, ctx, input) => port.getApartmentPlan(ctx, input) }),
  define({ name: 'search_furniture', title: 'Search furniture', annotations: read, result: 'json', input: schemas.search_furniture,
    description: 'Finds furniture by name, kind, room, transport, model, or dimensions. Returns room names, dimensions in centimeters, and transport (none, truck, or car).',
    example: { ...exampleMove, query: 'living room sofa' },
    run: (port, ctx, input) => port.searchFurniture(ctx, input) }),
  define({ name: 'add_room', title: 'Add room', annotations: {}, result: 'json', input: schemas.add_room,
    description: 'Adds a rectangular room to the floor plan, creating a manual plan if needed. All measurements are in meters.',
    example: { ...exampleMove, name: 'Living room', kind: 'living', x: 0, y: 0, width: 5, depth: 4 },
    run: (port, ctx, input) => port.addRoom(ctx, input) }),
  define({ name: 'update_room', title: 'Update room', annotations: edit, result: 'json', input: schemas.update_room,
    description: 'Updates the room name, kind, position, dimensions in meters, or whether it is enabled.',
    example: { ...exampleMove, roomId: 'room-id', width: 5.5 },
    run: (port, ctx, input) => port.updateRoom(ctx, input) }),
  define({ name: 'add_furniture', title: 'Add furniture', annotations: {}, result: 'json', input: schemas.add_furniture,
    description: 'Adds furniture to the floor plan. Dimensions are in meters, and transport defaults to truck.',
    example: { ...exampleMove, name: 'Sofa', w: 2, d: 0.85, h: 0.8 },
    run: (port, ctx, input) => port.addFurniture(ctx, input) }),
  define({ name: 'update_furniture', title: 'Update furniture', annotations: edit, result: 'json', input: schemas.update_furniture,
    description: 'Updates furniture fields such as name, kind, dimensions, position, room, transport, model, materials, weight, and notes.',
    example: { ...exampleMove, furnitureId: 'furniture-id', transport: 'car' },
    run: (port, ctx, input) => port.updateFurniture(ctx, input) }),
  define({ name: 'remove_furniture', title: 'Remove furniture', annotations: softDelete, result: 'json', input: schemas.remove_furniture,
    description: 'Soft-deletes furniture from the floor plan.',
    example: { ...exampleMove, furnitureId: 'furniture-id' },
    run: (port, ctx, input) => port.removeFurniture(ctx, input) }),
  define({ name: 'get_truck_plan', title: 'Get truck plan', annotations: read, result: 'json', input: schemas.get_truck_plan,
    description: 'Gets the truck configuration (cargo area, preset, default box size) and the most recent load plan saved by the app.',
    example: exampleMove,
    run: (port, ctx, input) => port.getTruckPlan(ctx, input) }),
  define({ name: 'update_truck_config', title: 'Update truck config', annotations: edit, result: 'json', input: schemas.update_truck_config,
    description: 'Updates the truck preset or cargo area dimensions in meters, and/or default box dimensions in centimeters. The app calculates the load plan.',
    example: { ...exampleMove, preset: 'medium' },
    run: (port, ctx, input) => port.updateTruckConfig(ctx, input) }),
] as const;

export type AnyAppTool = (typeof appTools)[number];
