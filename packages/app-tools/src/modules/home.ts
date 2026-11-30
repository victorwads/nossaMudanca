import { z } from "zod";
import { materialCategories } from "@nossa-mudanca/materials";
import {
  FURNITURE_KINDS,
  FURNITURE_TRANSPORTS,
  ROOM_KINDS,
  modelKeySchema,
  moveModelSchema,
  registeredMaterialIdSchema,
} from "@nossa-mudanca/planner-core";
import { defineTool, edit, read, softDelete } from "../declaration.js";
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
const furnitureFields = {
  name: z.string().trim().min(1).max(120),
  kind: z.enum(FURNITURE_KINDS),
  w: meters(20).describe("Width in meters."),
  d: meters(20).describe("Depth in meters."),
  h: meters(20).describe("Height in meters."),
  x: coordinate.describe("Center on the plan (meters)."),
  z: coordinate.describe(
    "Center on the plan (meters, corresponds to the plan’s y axis).",
  ),
  rotation: z
    .number()
    .min(-360)
    .max(360)
    .describe("Rotation in degrees around the vertical axis."),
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
    .array(z.object({ slot: id, materialId: registeredMaterialIdSchema }))
    .max(64)
    .describe("Materials by slot. Replaces the previous list."),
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
  defaultDims: { w: 0.4, d: 0.3, h: 0.2 },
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
      title: "Get floor plan",
      annotations: read,
      result: "json",
      description:
        "Gets the destination apartment plan: rooms (without detailed geometry) and furniture with room names, dimensions in centimeters, transport, and appearance.",
      example: exampleMove,
      run: (port, ctx, input): Promise<unknown> =>
        port.getApartmentPlan(ctx, input),
    }),
    defineTool(
      "search_furniture",
      z.object({ moveId, query: z.string().trim().min(1).max(200) }),
      {
        title: "Search furniture",
        annotations: read,
        result: "json",
        description:
          "Finds furniture by name, kind, room, transport, model, or dimensions. Returns room names, dimensions in centimeters, and transport (none, truck, or car).",
        example: { ...exampleMove, query: "living room sofa" },
        run: (port, ctx, input): Promise<unknown> =>
          port.searchFurniture(ctx, input),
      },
    ),
    defineTool("add_room", z.object({ moveId, ...roomFields }), {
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
        w: furnitureFields.w,
        d: furnitureFields.d,
        h: furnitureFields.h,
        roomId: roomId
          .optional()
          .describe(
            "Room for the furniture. If x and z are omitted, places it at the room center.",
          ),
        x: furnitureFields.x.optional(),
        z: furnitureFields.z.optional(),
        rotation: furnitureFields.rotation.default(0),
        transport: furnitureFields.transport.optional(),
        goesInTruck: furnitureFields.goesInTruck.optional(),
        modelId: furnitureFields.modelId.optional(),
        materialId: furnitureFields.materialId.optional(),
        materialOverrides: furnitureFields.materialOverrides.optional(),
        weightKg: furnitureFields.weightKg.optional(),
        elevation: furnitureFields.elevation.optional(),
        color: furnitureFields.color.optional(),
        notes: furnitureFields.notes.optional(),
      }),
      {
        title: "Add furniture",
        annotations: {},
        result: "json",
        description:
          "Adds furniture to the floor plan. Dimensions are in meters, and transport defaults to truck.",
        example: { ...exampleMove, name: "Sofa", w: 2, d: 0.85, h: 0.8 },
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
        w: furnitureFields.w.optional(),
        d: furnitureFields.d.optional(),
        h: furnitureFields.h.optional(),
        roomId: roomId
          .nullable()
          .optional()
          .describe("Use null to remove the furniture from the room."),
        x: furnitureFields.x.optional(),
        z: furnitureFields.z.optional(),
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
        title: "Update furniture",
        annotations: edit,
        result: "json",
        description:
          "Updates furniture fields such as name, kind, dimensions, position, room, transport, model, materials, weight, and notes.",
        example: {
          ...exampleMove,
          furnitureId: "furniture-id",
          transport: "car",
        },
        run: (port, ctx, input): Promise<unknown> =>
          port.updateFurniture(ctx, input),
      },
    ),
    defineTool("remove_furniture", z.object({ moveId, furnitureId }), {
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
        title: "List materials",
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
      title: "List models",
      annotations: read,
      result: "json",
      description:
        "Lists standard models and models shared by members of the move. Use id as modelId in its plan.",
      example: exampleMove,
      run: (port, ctx, input): Promise<unknown> => port.listModels(ctx, input),
    }),
    defineTool(
      "create_model",
      z.object({
        moveId,
        model: moveModelSchema.describe("Model to create for this move."),
      }),
      {
        title: "Create model",
        annotations: {},
        result: "json",
        description:
          "Creates a procedural or GLB model for the move. Use registered materials for all slots.",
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
        model: moveModelSchema.describe("Full replacement definition."),
      }),
      {
        title: "Update model",
        annotations: edit,
        result: "json",
        description:
          "Replaces the full definition of an existing model in the move. Standard models cannot be edited.",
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
