/**
 * Extrai do appinterface (Encaixe, somente leitura) o projeto HIGH e o catálogo de móveis.
 * Uso: pnpm --filter @nossa-mudanca/planner-core extract  (gera src/data/appinterfaceHigh.ts)
 * Depois rode `pnpm --filter @nossa-mudanca/planner-core sample` para atualizar docs/samples.
 * O appinterface precisa estar em ../../../appinterface com node_modules instalados.
 */
import { writeFileSync } from 'node:fs';
import defaultProject from '../../../../appinterface/src/defaultProject.json';
import {
  furnitureGroups,
  furnitureAnchors,
} from '../../../../appinterface/src/furnitureTransforms';

type Part = {
  name: string;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  bottom: number;
  color: string;
  rotation?: number;
};
type Group = { id: string; name: string; roomId: string; x: number; z: number; parts: Part[] };

const FLOOR = 0.028;
const r6 = (n: number) => Math.round(n * 1e6) / 1e6;

// Mesma classificação de truckLoad.ts (COVERED / BY_CAR_GROUPS / FIXED).
const COVERED =
  /:(mudanca-|mala-grande|caixa-\d\d|caixa-ventilador-\d|banqueta-\d|nicho-\d|prateleira-|cama|cabeceira|Cabeceira|mesa-|cadeira-|sofa|rack|estante$|esteira|armario-superior|guarda-roupa|lava-loucas-cooktop|Móvel cozinha|Geladeira|fogao|Micro-ondas|Máquina de lavar)/;
const SKIP = /:(tubulacao|dreno|pessoa)-/;

function kindOf(id: string): string {
  if (/:(caixa-\d\d|mudanca-)/.test(id)) return 'box';
  if (/:caixa-ventilador-\d/.test(id)) return 'other';
  if (/:(Geladeira|fogao|Micro-ondas|Máquina de lavar|lava-loucas|condensadora|ar-)/.test(id))
    return 'appliance';
  if (/:cama$/.test(id)) return 'bed';
  if (/:(tv-|robo-|home-theater-|caixa-areia)/.test(id)) return 'electronics';
  if (/:(vaso|pia|chuveiro|porta-quarto)/.test(id)) return 'fixture';
  if (/:(arvore-natal|pote-agua)/.test(id)) return 'decor';
  if (/:mala-/.test(id)) return 'other';
  return 'furniture';
}
const WEIGHTS: [RegExp, number][] = [
  [/:Geladeira/, 110],
  [/:Máquina de lavar/, 70],
  [/:lava-loucas/, 55],
  [/:Móvel cozinha/, 45],
  [/:rack$/, 35],
  [/:sofa$/, 45],
  [/:fogao$/, 30],
  [/:armario-superior$/, 15],
  [/:Micro-ondas/, 12],
  [/:esteira$/, 30],
  [/:cama$/, 45],
  [/:guarda-roupa$/, 75],
];

function corners(p: Part) {
  const a = p.rotation ?? 0,
    c = Math.cos(a),
    s = Math.sin(a);
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([i, j]) => ({
    x: p.x + ((i * p.w) / 2) * c + ((j * p.d) / 2) * s,
    z: p.z - ((i * p.w) / 2) * s + ((j * p.d) / 2) * c,
  }));
}

function entry(g: Group, source: string, goesInTruck: boolean, kind: string) {
  // Marcas de piso (folgas, faixas de 2 mm) não fazem parte do volume do móvel.
  const parts = g.parts.filter((p) => p.h > 0.0025 || g.parts.every((q) => q.h <= 0.0025));
  const pts = parts.flatMap(corners);
  const minX = Math.min(...pts.map((p) => p.x)),
    maxX = Math.max(...pts.map((p) => p.x));
  const minZ = Math.min(...pts.map((p) => p.z)),
    maxZ = Math.max(...pts.map((p) => p.z));
  const bottom = Math.min(...g.parts.map((p) => p.bottom));
  const top = Math.max(...parts.map((p) => p.bottom + p.h));
  const weight = WEIGHTS.find(([re]) => re.test(g.id))?.[1];
  return {
    id: g.id,
    name: g.name,
    kind,
    roomId: g.roomId,
    source,
    pivotX: r6(g.x),
    pivotZ: r6(g.z),
    offsetX: r6((minX + maxX) / 2 - g.x),
    offsetZ: r6((minZ + maxZ) / 2 - g.z),
    w: r6(maxX - minX),
    d: r6(maxZ - minZ),
    h: r6(top - bottom),
    elevation: r6(Math.max(0, bottom - FLOOR)),
    goesInTruck,
    ...(weight !== undefined ? { weightKg: weight } : {}),
    ...(parts[0]?.color ? { color: parts[0].color } : {}),
    ...(furnitureAnchors[g.id] ? { anchorId: furnitureAnchors[g.id] } : {}),
  };
}

const project = defaultProject as unknown as { rooms: never[] };
const pdf = (furnitureGroups(project.rooms) as unknown as Group[])
  .filter((g) => !SKIP.test(g.id))
  .map((g) => {
    const kind = kindOf(g.id);
    const extra = /:home-theater-(.+)$/.exec(g.id)?.[1];
    const named = extra
      ? { ...g, name: g.name + ' · ' + extra }
      : /:mudanca-/.test(g.id)
        ? {
            ...g,
            name:
              'Pilha de caixas ' +
              g.name.replace(/^Caixa de (.+) \d+ \(mudança\)$/, '($1) ') +
              g.id.slice(-1),
          }
        : g;
    // Caixas entram no caminhão pela lista de caixas do app, não pela planta (evita contar duas vezes).
    return entry(named, 'high-pdf', kind !== 'box' && COVERED.test(g.id), kind);
  });

const header = [
  '// Gerado por scripts/extract-appinterface.ts a partir do appinterface (Encaixe). Não edite à mão.',
  "import type { FurnitureCatalogEntry } from '../import/catalog.js';",
  '',
];
const out = [
  ...header,
  '/** Projeto HIGH (planta do PDF, 3 quartos) exportado pelo appinterface: src/defaultProject.json. */',
  'export const APPINTERFACE_HIGH_PROJECT: unknown = ' +
    JSON.stringify(defaultProject, null, 2) +
    ';',
  '',
  '/** Móveis do appinterface (movingFurniture, cômodos pdf-*), um volume envolvente por conjunto. */',
  'export const APPINTERFACE_FURNITURE_CATALOG: readonly FurnitureCatalogEntry[] = ' +
    JSON.stringify(pdf, null, 2) +
    ';',
  '',
].join('\n');
writeFileSync(new URL('../src/data/appinterfaceHigh.ts', import.meta.url), out);
console.log('móveis', pdf.length);
