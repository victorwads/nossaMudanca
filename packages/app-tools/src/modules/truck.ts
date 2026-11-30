import { z } from "zod";
import { defineTool, edit, read } from "../declaration.js";
import { TRUCK_PRESET_IDS } from "../truck.js";
import { exampleMove, meters, moveId } from "./shared.js";

const truckSize = z
  .object({ length: meters(20), width: meters(5), height: meters(5) })
  .describe("Interior cargo vehicle dimensions in meters.");
const boxCm = z.number().positive().max(300);

export const truckModule = {
  name: "truck",
  title: "Transport",
  tools: [
    defineTool("get_plan", z.object({ moveId }), {
      icon: "truck",
      progressLabel: { pt: "Lendo o plano de carga", en: "Reading the load plan" },
      title: "Get load plan",
      annotations: read,
      result: "json",
      description:
        "Gets the transport configuration (cargo area, preset, default box size) and the most recent load plan saved by the app.",
      example: exampleMove,
      run: (port, ctx, input): Promise<unknown> =>
        port.getTruckPlan(ctx, input),
    }),
    defineTool(
      "update_config",
      z
        .object({
          moveId,
          preset: z
            .enum(TRUCK_PRESET_IDS)
            .optional()
            .describe("Preset cargo area size. Ignored if truck is supplied."),
          truck: truckSize.optional(),
          defaultBoxCm: z
            .object({ width: boxCm, height: boxCm, depth: boxCm })
            .optional()
            .describe(
              "Default dimensions in centimeters for boxes without dimensions.",
            ),
        })
        .refine(
          (input) => input.preset || input.truck || input.defaultBoxCm,
          "Informe preset, truck ou defaultBoxCm.",
        ),
      {
        icon: "truck",
        progressLabel: { pt: "Atualizando o transporte", en: "Updating transport settings" },
        title: "Update configuration",
        annotations: edit,
        result: "json",
        description:
          "Updates the cargo vehicle preset or cargo area dimensions in meters, and/or default box dimensions in centimeters. The app calculates the load plan.",
        example: { ...exampleMove, preset: "medium" },
        run: (port, ctx, input): Promise<unknown> =>
          port.updateTruckConfig(ctx, input),
      },
    ),
  ],
} as const;
