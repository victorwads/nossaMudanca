import { encodeMaterial, getMaterial, materials } from "@nossa-mudanca/materials";
import {
  BOX_MODEL_ID,
  encodeModelDefinition,
  standardModels,
  type RegisteredModel,
} from "@nossa-mudanca/planner-core";
import { invalid } from "./errors.js";
import type { ModelsPort } from "./port.js";

export const listMaterials: ModelsPort["listMaterials"] = async (
  _ctx,
  { category },
) => ({
  materials: materials
    .filter((material) => !category || material.category === category)
    .map(encodeMaterial),
});
export const getRegisteredMaterial: ModelsPort["getMaterial"] = async (
  _ctx,
  { materialId },
) => {
  const material = getMaterial(materialId);
  if (!material) throw invalid("Unknown material ID.");
  return { material: encodeMaterial(material) };
};
export const modelView = ({ id, ...model }: RegisteredModel) => ({ id, ...encodeModelDefinition(model) });
export const modelLists = (models: RegisteredModel[]) => ({
  standard: standardModels.map(modelView),
  models: models.filter(({ id }) => id !== BOX_MODEL_ID).map(modelView),
});
