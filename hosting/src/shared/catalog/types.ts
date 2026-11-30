import type { Viewer3DMaterial, Viewer3DPart } from '@design/viewer3d';

export const CATALOG_COLLECTIONS = {
  models: 'catalog/models/items',
  materials: 'catalog/materials/items',
} as const;

export interface CatalogMaterial extends Viewer3DMaterial {
  id: string;
  name: string;
  nameEn?: string;
  type: 'pbr';
  category: 'glass' | 'wood' | 'fabric' | 'metal' | 'other';
  color: string;
  roughness: number;
  metalness: number;
  thumbnail?: string;
}

export interface CatalogModelSlot {
  slot: string;
  defaultMaterialId: string;
}

export type CatalogModel = {
  id: string;
  name: string;
  nameEn?: string;
  kind: string;
  defaultDims: { w: number; d: number; h: number };
  materialSlots: readonly CatalogModelSlot[];
  thumbnail?: string;
} & ({ file: string; parts?: never } | { parts: readonly Viewer3DPart[]; file?: never });

export interface CatalogSnapshot {
  models: readonly CatalogModel[];
  materials: readonly CatalogMaterial[];
  fromCache: boolean;
}
