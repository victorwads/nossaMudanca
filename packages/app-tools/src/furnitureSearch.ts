import { encodeFurniture, type Furniture } from '@nossa-mudanca/planner-core';
import type { FurnitureSearchEntry } from './types.js';

export function furnitureSearchEntry(item: Furniture, roomName: string | null): FurnitureSearchEntry {
  // Documentos antigos podem não ter posição/rotação: a leitura continua tolerante.
  return { ...encodeFurniture({ ...item, x: item.x ?? 0, z: item.z ?? 0, rotation: item.rotation ?? 0 }), roomName };
}

/** Texto estável independente do idioma do aparelho: o índice é compartilhado. */
const kinds: Record<Furniture['kind'], string> = {
  furniture: 'móvel furniture', appliance: 'eletrodoméstico appliance', bed: 'cama bed',
  box: 'caixa box', electronics: 'eletrônico electronics', fixture: 'instalação fixture',
  decor: 'decoração decor', other: 'outro other',
};
const transports: Record<Furniture['transport'], string> = {
  none: 'sem transporte / not transported', truck: 'caminhão / truck', car: 'carro / car',
};
const dimensionsText = ({ width, depth, height }: FurnitureSearchEntry['dimensions']) =>
  `${width} × ${depth} × ${height} m`;
// Continue to match queries that mention sizes in centimeters.
const centimetersText = ({ width, depth, height }: FurnitureSearchEntry['dimensions']) => {
  const cm = (meters: number) => Math.round(meters * 1000) / 10;
  return `${cm(width)} × ${cm(depth)} × ${cm(height)} cm`;
};

export function furnitureSearchText(item: FurnitureSearchEntry): string {
  return [
    item.name,
    `Tipo: ${kinds[item.kind]}`,
    `Dimensões: ${centimetersText(item.dimensions)}`,
    item.roomName ? `Cômodo: ${item.roomName}` : 'Sem cômodo / no room',
    `Transporte: ${transports[item.transport]}`,
    item.modelId ? `Modelo: ${item.modelId}` : 'Sem modelo / no model',
  ].join(' · ');
}

const words = (text: string): string[] =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
const filler = new Set(['a', 'o', 'as', 'os', 'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'onde', 'esta', 'fica', 'vai', 'qual', 'que', 'o', 'where', 'what', 'is', 'the', 'in', 'to', 'goes']);

/** Substrings em todos os termos relevantes; não depende de IA ou do índice vetorial. */
export function matchFurniture(item: FurnitureSearchEntry, query: string): boolean {
  const terms = words(query).filter((word) => !filler.has(word));
  const haystack = words([item.name, item.id, item.roomName, kinds[item.kind], transports[item.transport], item.modelId, dimensionsText(item.dimensions), centimetersText(item.dimensions)].join(' '));
  return terms.length > 0 && terms.every((term) => haystack.some((word) => word.includes(term)));
}

export function searchFurnitureText(items: readonly FurnitureSearchEntry[], query: string): FurnitureSearchEntry[] {
  return items.filter((item) => matchFurniture(item, query));
}
