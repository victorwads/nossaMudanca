import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHighProject } from "../../../appinterface/src/highProject";
import { createFurnishedHighProject } from "../../../appinterface/src/highFurnishedProject";
import { furnishedHighLayout } from "../../../appinterface/src/furnitureLayout";
import {
  furnitureAnchors,
  furnitureGroups,
} from "../../../appinterface/src/furnitureTransforms";
import { exportArchitecture } from "./architecture.js";
import {
  apartmentPlanSchema,
  createHomeFile,
  createPlanFile,
  createModelFile,
  BOX_MODEL_ID,
  modelSlug,
  moveModelSchema,
  roomAt,
  type FurnitureKind,
  type FurnitureTransport,
  type MoveModel,
} from "../../packages/planner-core/src/index.js";
import { modelGeometry, round, type Part } from "./geometry.js";
import { appInterfaceProjectSchema } from "./privateProject.js";

const [output, source, variant = "default", ...extras] = process.argv.slice(2);
if (!["default", "pdf", "furnished"].includes(variant) || extras.length) {
  throw new Error("Uso: pnpm export:appinterface [default|pdf|furnished]");
}
const project =
  variant === "default"
    ? (JSON.parse(
        readFileSync(join(source, "src/defaultProject.json"), "utf8"),
      ) as ReturnType<typeof createHighProject>)
    : variant === "pdf"
      ? createHighProject()
      : createFurnishedHighProject();
const parsed = appInterfaceProjectSchema.parse(project);
const {
  rooms: sourceRooms,
  furniturePoses: poses = {},
  name,
  measurementNote,
} = parsed;
const rooms = exportArchitecture(sourceRooms, project.rooms);

type Group = {
  id: string;
  name: string;
  roomId: string;
  x: number;
  z: number;
  parts: Part[];
};
function furnishedGroups(): Group[] {
  const groups = new Map<string, Group>();
  let chair = 0;
  for (const part of furnishedHighLayout(project.rooms)) {
    const [label, detail] = part.name.split(" · ");
    if (label.startsWith("Cadeira") && !detail) chair++;
    const type =
      label === "Travesseiro"
        ? "Cama"
        : /^(Gabinete|Lavatório)$/.test(label)
          ? "Pia"
          : label;
    const id = `${part.roomId}:${type}${label.startsWith("Cadeira") ? `-${chair}` : ""}`;
    const existing = groups.get(id);
    if (existing) existing.parts.push(part);
    else
      groups.set(id, {
        id,
        name: type,
        roomId: part.roomId,
        x: part.x,
        z: part.z,
        parts: [part],
      });
  }
  return [...groups.values()];
}
const groups =
  project.template === "high"
    ? furnishedGroups()
    : furnitureGroups(project.rooms);
const byId = new Map(groups.map((group) => [group.id, group]));
const models = new Map<string, MoveModel>();
const slugOf = (name: string) => {
  const slug = modelSlug(name);
  if (!slug || slug === BOX_MODEL_ID)
    throw new Error(`Nome de modelo inválido: ${name}`);
  return slug;
};
const partSet = (group: Group) =>
  group.parts.filter((part) => !part.name.includes(" · folga "));
const byCar =
  /^(tv-|televisão|robo-aspirador|caixa-areia-automatica|pote-agua-|home-theater-|mala-pequena|mala-cabine|monitor)/i;
const fixed =
  /^(vaso|pia|chuveiro|ar-|condensadora|porta-quarto|arvore-natal|churrasqueira|área de banho)/i;
const truck =
  /^(mala-grande|caixa-ventilador-|banqueta-|nicho-|prateleira-|cama|cabeceira|mesa|cadeira|sofa|sofá|rack|estante|esteira|armario-superior|guarda-roupa|lava-loucas-cooktop|móvel cozinha|geladeira|fogao|micro-ondas|máquina de lavar)/i;
function classify(key: string): FurnitureKind {
  if (/^(caixa-[0-9]{2}|mudanca-)/.test(key)) return "box";
  if (
    /^(geladeira|fogao|micro-ondas|máquina de lavar|lava-loucas|condensadora|ar-)/i.test(
      key,
    )
  )
    return "appliance";
  if (/^cama$/i.test(key)) return "bed";
  if (/^(tv-|televisão|robo-|home-theater-|caixa-areia)/i.test(key))
    return "electronics";
  if (/^(vaso|pia|chuveiro|porta-quarto|churrasqueira)/i.test(key))
    return "fixture";
  if (/^(arvore-natal|pote-agua-|tapete)/i.test(key)) return "decor";
  if (/^(mala-|caixa-ventilador-)/.test(key)) return "other";
  return "furniture";
}
function transportOf(key: string, kind: FurnitureKind): FurnitureTransport {
  // Inventory boxes are tracked separately by the app; sold items and fixtures do not travel.
  if (kind === "box" || fixed.test(key) || /^(sofa|fogao)$/.test(key))
    return "none";
  return byCar.test(key) ? "car" : truck.test(key) ? "truck" : "none";
}
function modelName(group: Group, key: string) {
  if (/^cama$/i.test(key)) return "Cama";
  if (/^prateleira-/.test(key)) return "Prateleira";
  if (/^mesa-.*\d$/.test(key) && /^Mesa de escritório/.test(group.name))
    return "Mesa de escritório";
  if (/^(Cabeceira|cabeceira)/.test(key)) return "Mesinha";
  if (/^home-theater-/.test(key))
    return `${group.name} · ${key.slice("home-theater-".length)}`;
  return group.name.replace(/ (?:d+)$/, "");
}
const itemIds = new Set<string>();
function itemSlug(key: string) {
  const base = modelSlug(key) ?? "item";
  let id = base;
  for (let n = 2; itemIds.has(id); n++) id = `${base.slice(0, 122)}-${n}`;
  itemIds.add(id);
  return id;
}
const furniture = groups.flatMap((group) => {
  const key = group.id.slice(group.id.indexOf(":") + 1);
  if (/^(tubulacao|dreno|pessoa)-/.test(key) || /^(porta-quarto|churrasqueira)/i.test(key)) return [];
  const parts = partSet(group);
  if (!parts.length) return [];
  const { x: modelX, z: modelZ, bottom, model } = modelGeometry(parts);
  const kind = classify(key);
  const label = modelName(group, key);
  let modelId = slugOf(label);
  // Same type and normalized geometry share a model. Preserve mirrored or otherwise different variants.
  const geometryKey = (value: Pick<MoveModel, "parts" | "materialSlots">) =>
    JSON.stringify([value.parts, value.materialSlots]);
  let n = 2;
  while (
    models.has(modelId) &&
    geometryKey(models.get(modelId)!) !== geometryKey(model)
  ) {
    modelId = slugOf(`${label} ${n++}`);
  }
  if (!models.has(modelId))
    models.set(
      modelId,
      moveModelSchema.parse({
        ...model,
        name: modelId === slugOf(label) ? label : `${label} ${n - 1}`,
        kind,
      }),
    );

  const anchorId = furnitureAnchors[group.id];
  const anchor = byId.get(anchorId);
  const anchorPose = poses[anchorId];
  const anchored = Boolean(!poses[group.id] && anchor && anchorPose);
  const pivot = anchored ? anchor! : group;
  const pose = poses[group.id] ?? (anchored ? anchorPose : undefined);
  const rotation = pose?.rotation ?? 0;
  const radians = (rotation * Math.PI) / 180;
  const dx = modelX - pivot.x,
    dz = modelZ - pivot.z;
  const x = round(
    (pose?.x ?? pivot.x) + dx * Math.cos(radians) + dz * Math.sin(radians),
  );
  const z = round(
    (pose?.z ?? pivot.z) - dx * Math.sin(radians) + dz * Math.cos(radians),
  );
  const floor = 0.028;
  const heightShift =
    pose?.height === undefined
      ? 0
      : pose.height +
        floor -
        Math.min(...pivot.parts.map(({ bottom }) => bottom));
  const elevation = round(Math.max(0, bottom - floor + heightShift));
  return [
    {
      id: itemSlug(group.id),
      name: group.name,
      roomId: roomAt(rooms, { x, y: z })?.id ?? group.roomId,
      ...model.defaultDims,
      kind,
      x,
      z,
      rotation: round(rotation),
      elevation,
      transport: transportOf(key, kind),
      modelId,
    },
  ];
});
const plan = apartmentPlanSchema.parse({
  version: 1,
  name,
  rooms,
  furniture,
  measurementNote,
});
if (plan.furniture.some(({ modelId }) => !modelId || !models.has(modelId)))
  throw new Error("Referência de modelo ausente");
const modelDir = join(output, "models");
mkdirSync(modelDir, { recursive: true });
const json = (path: string, data: unknown) =>
  writeFileSync(path, JSON.stringify(data, null, 2) + "\n");
const portablePlan = createPlanFile(plan);
json(join(output, "plan.json"), portablePlan);
json(join(output, "furniture.json"), portablePlan.furniture);
for (const [id, model] of models) json(join(modelDir, `${id}.json`), createModelFile({ ...model, id }));
// models/ is generated output; remove stale model exports from previous runs.
for (const entry of readdirSync(modelDir, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.endsWith(".json") && !models.has(entry.name.slice(0, -5)))
    unlinkSync(join(modelDir, entry.name));
}
const bundle = createHomeFile(plan, Array.from(models, ([id, model]) => ({ ...model, id })));
json(join(output, "novo-lar.nossa-mudanca.json"), bundle);
writeFileSync(join(output, "README.md"), [
  "# Exportação do appinterface", "",
  `Origem: ${variant}. ${rooms.length} cômodos, ${furniture.length} objetos e ${models.size} modelos.`, "",
  "1. Selecione a mudança de destino e abra **Novo lar → Importar**.",
  "2. Selecione **novo-lar.nossa-mudanca.json** (recomendado) ou selecione/arraste esta pasta inteira.",
  "3. Confira a prévia e confirme. Se já houver planta, o app baixa um backup antes de substituí-la.", "",
  "Os arquivos separados continuam disponíveis: plan.json inclui os objetos; models/ traz os modelos. furniture.json é só para conferência. O app ignora as cópias idênticas quando você importa a pasta inteira.", "",
  "Confira as cotas, acabamentos, posição e transporte no app: geometrias e materiais são aproximados. Não publique os arquivos no Git.", "",
].join("\n"));
console.log(
  `${rooms.length} cômodos, ${furniture.length} objetos, ${models.size} modelos em ${output}`,
);
