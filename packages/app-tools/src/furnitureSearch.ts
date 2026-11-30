import type { Furniture } from '@nossa-mudanca/planner-core';
import type { FurnitureSearchEntry } from './types.js';

const cm = (value: number) => Math.round(value * 1000) / 10;
export function furnitureSearchEntry(item: Furniture, roomName: string | null): FurnitureSearchEntry {
  const dimensionsCm = { width: cm(item.w), depth: cm(item.d), height: cm(item.h) };
  return { ...item, roomName, dimensionsCm };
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
const dimensionsText = ({ width, depth, height }: FurnitureSearchEntry['dimensionsCm']) =>
  `${width} × ${depth} × ${height} cm`;

export function furnitureSearchText(item: FurnitureSearchEntry): string {
  return [
    item.name,
    `Tipo: ${kinds[item.kind]}`,
    `Dimensões: ${dimensionsText(item.dimensionsCm)}`,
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
  const haystack = words([item.name, item.id, item.roomName, kinds[item.kind], transports[item.transport], item.modelId, dimensionsText(item.dimensionsCm)].join(' '));
  return terms.length > 0 && terms.every((term) => haystack.some((word) => word.includes(term)));
}

export function searchFurnitureText(items: readonly FurnitureSearchEntry[], query: string): FurnitureSearchEntry[] {
  return items.filter((item) => matchFurniture(item, query));
}
