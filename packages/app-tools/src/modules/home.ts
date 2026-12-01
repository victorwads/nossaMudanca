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
    defineTool("add_room", z.object({ moveId, ...roomFields }), {
      icon: "house",
      progressLabel: { pt: "Adicionando o cômodo", en: "Adding the room" },
      title: "Add room",
      annotations: {},
      result: "json",
      description:
        "Adds a rectangular room to the floor plan, creating a manual plan if needed. All measurements are in meters.",
      example: {
        ...exampleMove,
        name: "Living room",
        kind: "living",
        x: 0,
        y: 0,
        width: 5,
        depth: 4,
      },
      run: (port, ctx, input): Promise<unknown> => port.addRoom(ctx, input),
    }),
    defineTool(
      "update_room",
      z.object({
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
      {
        icon: "house",
        progressLabel: { pt: "Atualizando o cômodo", en: "Updating the room" },
        title: "Update room",
        annotations: edit,
        result: "json",
        description:
          "Updates the room name, kind, position, dimensions in meters, or whether it is enabled.",
        example: { ...exampleMove, roomId: "room-id", width: 5.5 },
        run: (port, ctx, input): Promise<unknown> =>
          port.updateRoom(ctx, input),
      },
    ),
    defineTool(
      "add_furniture",
      z.object({
        moveId,
        name: furnitureFields.name,
        kind: furnitureFields.kind.default("furniture"),
        dimensions: furnitureDimensions.optional().describe("Width, depth and height in meters. Required unless all legacy w, d and h are supplied."),
        ...legacyDimensions,
        roomId: roomId
          .optional()
          .describe(
            "Room for the furniture. If x and z are omitted, places it at the room center.",
          ),
        x: furnitureFields.x.optional(),
        z: furnitureFields.z.optional(),
        rotationDegrees: furnitureFields.rotationDegrees.optional(),
        rotation: furnitureFields.rotation.optional(),
        transport: furnitureFields.transport.optional(),
        goesInTruck: furnitureFields.goesInTruck.optional(),
        modelId: furnitureFields.modelId.optional(),
        materialId: furnitureFields.materialId.optional(),
        materialOverrides: furnitureFields.materialOverrides.optional(),
        weightKg: furnitureFields.weightKg.optional(),
        elevation: furnitureFields.elevation.optional(),
        color: furnitureFields.color.optional(),
        notes: furnitureFields.notes.optional(),
      }).refine(
        ({ dimensions, w, d, h }) => dimensions !== undefined || (w !== undefined && d !== undefined && h !== undefined),
        { path: ["dimensions"], message: "Provide dimensions {width, depth, height} in meters or all legacy fields w, d and h." },
      ),
      {
        icon: "armchair",
        progressLabel: { pt: "Adicionando o móvel", en: "Adding the furniture" },
        title: "Add furniture",
        annotations: {},
        result: "json",
        description:
          "Adds furniture and returns it with dimensions {width, depth, height} in meters. Prefer dimensions over legacy w, d and h. Rotation defaults to 0 degrees and transport to truck.",
        example: { ...exampleMove, name: "Sofa", dimensions: { width: 2, depth: 0.85, height: 0.8 } },
        run: (port, ctx, input): Promise<unknown> =>
          port.addFurniture(ctx, input),
      },
    ),
    defineTool(
      "update_furniture",
      z.object({
        moveId,
        furnitureId,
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
      }),
      {
        icon: "armchair",
        progressLabel: { pt: "Atualizando o móvel", en: "Updating the furniture" },
        title: "Update furniture",
        annotations: edit,
        result: "json",
        description:
          "Updates only the supplied fields and returns the full furniture item. Use dimensions {width, depth, height} in meters, with any subset of axes; legacy w, d and h also work.",
        example: {
          ...exampleMove,
          furnitureId: "furniture-id",
          dimensions: { depth: 0.9 },
          transport: "car",
        },
        run: (port, ctx, input): Promise<unknown> =>
          port.updateFurniture(ctx, input),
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
    defineTool(
      "create_model",
      z.object({
        moveId,
        model: modelDefinition.describe("Procedural or GLB definition. Use defaultDimensions {width, depth, height} in meters. Legacy defaultDims {w, d, h} also works."),
      }),
      {
        icon: "box",
        progressLabel: { pt: "Criando o modelo", en: "Creating the model" },
        title: "Create model",
        annotations: {},
        result: "json",
        description:
          "Creates a procedural or GLB model for the move and returns it with defaultDimensions in meters. Use registered materials for all slots.",
        example: { ...exampleMove, model: exampleModel },
        run: (port, ctx, input): Promise<unknown> =>
          port.createModel(ctx, input),
      },
    ),
    defineTool(
      "update_model",
      z.object({
        moveId,
        modelId: modelKeySchema.describe(
          "Model document ID from home_list_models.",
        ),
        model: modelDefinition.describe("Full replacement definition. Use defaultDimensions {width, depth, height} in meters. Legacy defaultDims {w, d, h} also works."),
      }),
      {
        icon: "box",
        progressLabel: { pt: "Atualizando o modelo", en: "Updating the model" },
        title: "Update model",
        annotations: edit,
        result: "json",
        description:
          "Replaces a move model and returns it with defaultDimensions in meters. Built-in models cannot be edited.",
        example: {
          ...exampleMove,
          modelId: "storage-bin",
          model: exampleModel,
        },
        run: (port, ctx, input): Promise<unknown> =>
          port.updateModel(ctx, input),
      },
    ),
  ],
} as const;
