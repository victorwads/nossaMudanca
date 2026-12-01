import { z } from "zod";
import { materialCategories } from "@nossa-mudanca/materials";
import {
  FURNITURE_KINDS,
  FURNITURE_TRANSPORTS,
  ROOM_KINDS,
  dimensionsSchema,
  modelKeySchema,
  moveModelSchema,
  portableModelDefinitionSchema,
  registeredMaterialIdSchema,
} from "@nossa-mudanca/planner-core";
import { defineTool, edit, read, softDelete } from "../declaration.js";
import { summarizeLists, summarizeModels } from "../toolSummaries.js";
import { exampleMove, id, meters, moveId } from "./shared.js";

const roomId = id.describe("Room ID returned by home_get_plan.");
const furnitureId = id.describe("Furniture ID returned by home_get_plan.");
const coordinate = z.number().min(-1000).max(1000);
const roomFields = {
  name: z.string().trim().min(1).max(80),
  kind: z.enum(ROOM_KINDS),
  x: coordinate.describe("Top-left corner on the plan (meters)."),
  y: coordinate.describe(
    "Top-left corner on the plan (meters, y increases downward).",
  ),
  width: meters(100).describe("Width in meters."),
  depth: meters(100).describe("Depth in meters."),
};
const dimension = meters(20);
const furnitureDimensions = dimensionsSchema.extend({
  width: dimension,
  depth: dimension,
  height: dimension,
});
const legacyDimensions = {
  w: dimension.optional().describe("Legacy width in meters. Prefer dimensions.width."),
  d: dimension.optional().describe("Legacy depth in meters. Prefer dimensions.depth."),
  h: dimension.optional().describe("Legacy height in meters. Prefer dimensions.height."),
};
const rotationDegrees = z.number().min(-360).max(360);
const modelDefinition = z.union([portableModelDefinitionSchema, moveModelSchema]);
const furnitureFields = {
  name: z.string().trim().min(1).max(120),
  kind: z.enum(FURNITURE_KINDS),
  x: coordinate.describe("Center on the plan (meters)."),
  z: coordinate.describe(
    "Center on the plan (meters, corresponds to the plan’s y axis).",
  ),
  rotationDegrees: rotationDegrees.describe("Rotation around the vertical axis, in degrees."),
  rotation: rotationDegrees.describe("Legacy rotation in degrees. Prefer rotationDegrees."),
  transport: z
    .enum(FURNITURE_TRANSPORTS)
    .describe("Furniture transport: none, truck, or car."),
  goesInTruck: z
    .boolean()
    .describe(
      "Legacy field. Prefer transport, which takes precedence when supplied.",
    ),
  modelId: modelKeySchema.describe("Model slug from home_list_models."),
  materialId: registeredMaterialIdSchema,
  materialOverrides: z
    .union([
      z.record(id, registeredMaterialIdSchema).refine((slots) => Object.keys(slots).length <= 64, "Use at most 64 material slots."),
      z.array(z.object({ slot: id, materialId: registeredMaterialIdSchema })).max(64),
    ])
    .describe("Object mapping slot names to material IDs. Replaces previous overrides. The legacy list of {slot, materialId} also works."),
  weightKg: z.number().nonnegative().max(2000),
  elevation: z
    .number()
    .nonnegative()
    .max(20)
    .describe("Height of the base above the floor, in meters."),
  color: z.string().trim().max(40),
  notes: z.string().trim().max(2000),
};

const exampleModel = {
  name: "Storage bin",
  defaultDimensions: { width: 0.4, depth: 0.3, height: 0.2 },
  materialSlots: [
    { slot: "body", materialId: "matte-plastic", color: "#558899" },
  ],
  parts: [
    {
      slot: "body",
      center: [0, 0.5, 0] as const,
      size: { width: 1, height: 1, depth: 1 },
    },
  ],
};

export const homeModule = {
  name: "home",
  title: "Home",
  tools: [
    defineTool("get_plan", z.object({ moveId }), {
      icon: "house",
      progressLabel: { pt: "Lendo a planta", en: "Reading the floor plan" },
      title: "Get home plan summary",
      summarize: summarizeLists("rooms", "furniture"),
      annotations: read,
      result: "json",
      description:
        "Returns a summary of the new home’s rooms and furniture, without detailed floor or wall geometry. Furniture has room names, dimensions {width, depth, height} in meters, rotationDegrees, transport, and appearance.",
      example: exampleMove,
      run: (port, ctx, input): Promise<unknown> =>
        port.getApartmentPlan(ctx, input),
    }),
    defineTool(
      "search_furniture",
      z.object({ moveId, query: z.string().trim().min(1).max(200) }),
      {
        icon: "search",
        progressLabel: { pt: "Buscando móveis", en: "Searching furniture" },
        title: "Search furniture",
        summarize: summarizeLists("furniture"),
        annotations: read,
        result: "json",
        description:
          "Finds furniture by name, kind, room, transport, model, or size. Returns the same furniture fields as home_get_plan, including dimensions in meters and room names.",
        example: { ...exampleMove, query: "living room sofa" },
        run: (port, ctx, input): Promise<unknown> =>
          port.searchFurniture(ctx, input),
      },
    ),
    defineTool("upsert_room", z.object({
      moveId, id: roomId.optional(), enabled: z.boolean().optional(),
      ...z.object(roomFields).partial().shape,
    }).refine(({ id, name, kind, x, y, width, depth }) => id !== undefined || [name, kind, x, y, width, depth].every(field => field !== undefined), "Para criar um cômodo, informe nome, tipo, posição e dimensões."), {
      icon: "house", progressLabel: { pt: "Salvando o cômodo", en: "Saving the room" },
      title: "Upsert room", annotations: {}, result: "json",
      description: "With id, updates only supplied room fields. Without id, adds a rectangular room. Measurements are in meters.",
      example: { ...exampleMove, name: "Living room", kind: "living", x: 0, y: 0, width: 5, depth: 4 },
      run: (port, ctx, input): Promise<unknown> => port.upsertRoom(ctx, input),
    }),
    defineTool(
      "upsert_furniture",
      z.object({
        moveId,
        id: furnitureId.optional(),
        name: furnitureFields.name.optional(),
        kind: furnitureFields.kind.optional(),
        dimensions: furnitureDimensions.partial().optional().describe("Width, depth and/or height in meters. Omitted axes stay unchanged. Values here take precedence over legacy w, d and h."),
        ...legacyDimensions,
        roomId: roomId
          .nullable()
          .optional()
          .describe("Use null to remove the furniture from the room."),
        x: furnitureFields.x.optional(),
        z: furnitureFields.z.optional(),
        rotationDegrees: furnitureFields.rotationDegrees.optional(),
        rotation: furnitureFields.rotation.optional(),
        transport: furnitureFields.transport.optional(),
        goesInTruck: furnitureFields.goesInTruck.optional(),
        modelId: furnitureFields.modelId
          .nullable()
          .optional()
          .describe("Use null to clear the model."),
        materialId: furnitureFields.materialId
          .nullable()
          .optional()
          .describe("Use null to clear the default material."),
        materialOverrides: furnitureFields.materialOverrides
          .nullable()
          .optional()
          .describe("Use null to clear all slot materials."),
        weightKg: furnitureFields.weightKg.optional(),
        elevation: furnitureFields.elevation.optional(),
        color: furnitureFields.color.optional(),
        notes: furnitureFields.notes.optional(),
      }).refine(({ id, name, dimensions, w, d, h }) => id !== undefined || (name !== undefined && (dimensions?.width ?? w) !== undefined && (dimensions?.depth ?? d) !== undefined && (dimensions?.height ?? h) !== undefined), "Para criar um móvel, informe o nome e as três dimensões."),
      {
        icon: "armchair", progressLabel: { pt: "Salvando o móvel", en: "Saving furniture" },
        title: "Upsert furniture", annotations: {}, result: "json",
        description: "With id, updates only supplied fields. Without id, creates furniture with a name and all three dimensions in meters. Prefer dimensions; legacy w, d and h also work.",
        example: { ...exampleMove, name: "Sofa", dimensions: { width: 2, depth: 0.85, height: 0.8 } },
        run: (port, ctx, input): Promise<unknown> => port.upsertFurniture(ctx, input),
      },
    ),
    defineTool("remove_furniture", z.object({ moveId, furnitureId }), {
      icon: "armchair",
      progressLabel: { pt: "Removendo o móvel", en: "Removing the furniture" },
      title: "Remove furniture",
      annotations: softDelete,
      result: "json",
      description: "Soft-deletes furniture from the floor plan.",
      example: { ...exampleMove, furnitureId: "furniture-id" },
      run: (port, ctx, input): Promise<unknown> =>
        port.removeFurniture(ctx, input),
    }),
    defineTool(
      "list_materials",
      z.object({
        category: z
          .enum(materialCategories)
          .optional()
          .describe("Filter by material category."),
      }),
      {
        icon: "layers",
        progressLabel: { pt: "Listando materiais", en: "Listing materials" },
        title: "List materials",
        summarize: summarizeLists("materials"),
        annotations: read,
        result: "json",
        description:
          "Lists versioned PBR materials, optionally filtered by category. Tintable materials accept an RGB color.",
        example: { category: "wood" },
        run: (port, ctx, input): Promise<unknown> =>
          port.listMaterials(ctx, input),
      },
    ),
    defineTool(
      "get_material",
      z.object({ materialId: registeredMaterialIdSchema }),
      {
        icon: "layers",
        progressLabel: { pt: "Lendo o material", en: "Reading the material" },
        title: "Get material",
        annotations: read,
        result: "json",
        description:
          "Returns physical parameters and texture maps for a registered material.",
        example: { materialId: "cardboard" },
        run: (port, ctx, input): Promise<unknown> =>
          port.getMaterial(ctx, input),
      },
    ),
    defineTool("list_models", z.object({ moveId }), {
      icon: "box",
      progressLabel: { pt: "Listando modelos", en: "Listing models" },
      title: "List models",
      summarize: summarizeModels,
      annotations: read,
      result: "json",
      description:
        "Lists built-in and move-specific models with defaultDimensions {width, depth, height} in meters. Use their id as modelId for furniture.",
      example: exampleMove,
      run: (port, ctx, input): Promise<unknown> => port.listModels(ctx, input),
    }),
    defineTool("upsert_model", z.object({
      moveId,
      slug: modelKeySchema.optional().describe("Model slug from home_list_models. Defaults to the normalized model name."),
      model: modelDefinition.describe("Complete procedural or GLB definition. Default dimensions are in meters."),
    }), {
      icon: "box", progressLabel: { pt: "Salvando o modelo", en: "Saving the model" },
      title: "Upsert model", annotations: edit, result: "json",
      description: "Creates or replaces a move model by slug. Omit slug to derive it from the model name. Built-in models cannot be edited.",
      example: { ...exampleMove, model: exampleModel },
      run: (port, ctx, input): Promise<unknown> => port.upsertModel(ctx, input),
    }),
  ],
} as const;
