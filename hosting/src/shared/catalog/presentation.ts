import { useEffect, useState } from 'react';
import type {
  Viewer3DBox,
  Viewer3DMaterial,
  Viewer3DModel,
  Viewer3DModelSource,
} from '@design/viewer3d';
import { getCatalogService } from './service';
import type { CatalogMaterial, CatalogModel } from './types';

interface ReadyCatalog {
  models: readonly CatalogModel[];
  materials: readonly CatalogMaterial[];
  sources: ReadonlyMap<string, Viewer3DModelSource>;
  surfaces: ReadonlyMap<string, Viewer3DMaterial>;
  thumbnails: ReadonlyMap<string, string>;
}

type State = { status: 'loading' | 'error' } | ({ status: 'ready' } & ReadyCatalog);
const loading: State = { status: 'loading' };
let pending: Promise<ReadyCatalog> | null = null;

function load() {
  const service = getCatalogService();
  if (!service) return Promise.reject(new Error('Catalog unavailable'));
  pending ??= service
    .list()
    .then(async ({ models, materials }) => {
      const sources = new Map<string, Viewer3DModelSource>();
      const surfaces = new Map<string, Viewer3DMaterial>();
      const thumbnails = new Map<string, string>();
      await Promise.all([
        ...models.map(async (model) => {
          try {
            sources.set(model.id, await service.modelSource(model));
          } catch {
            /* block fallback */
          }
        }),
        ...materials.map(async (material) => {
          surfaces.set(material.id, await service.viewerMaterial(material));
        }),
        ...[...models, ...materials].map(async ({ thumbnail }) => {
          if (!thumbnail) return;
          try {
            thumbnails.set(thumbnail, await service.assetUrl(thumbnail));
          } catch {
            /* missing offline */
          }
        }),
      ]);
      return { models, materials, sources, surfaces, thumbnails };
    })
    .catch((error: unknown) => {
      pending = null;
      throw error;
    });
  return pending;
}

export function useCatalog(enabled = true) {
  const [state, setState] = useState<State>(loading);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    void load().then(
      (catalog) => {
        if (active) setState({ status: 'ready', ...catalog });
      },
      () => {
        if (active) setState({ status: 'error' });
      },
    );
    return () => {
      active = false;
    };
  }, [enabled, attempt]);
  return {
    state,
    retry: () => {
      pending = null;
      setState(loading);
      setAttempt((n) => n + 1);
    },
  };
}

interface FurnitureStyle {
  modelId?: string | undefined;
  materialId?: string | undefined;
  materialOverrides?: Readonly<Record<string, string>> | undefined;
}

export function styledVolume(
  box: Viewer3DBox,
  style: FurnitureStyle,
  catalog: State,
): Viewer3DBox | Viewer3DModel {
  if (catalog.status !== 'ready') return box;
  const material = style.materialId ? catalog.surfaces.get(style.materialId) : undefined;
  const volume = material ? { ...box, material } : box;
  const model = style.modelId ? catalog.models.find(({ id }) => id === style.modelId) : undefined;
  const source = model ? catalog.sources.get(model.id) : undefined;
  if (!source || !model) return volume;
  const materialSlots = Object.fromEntries(
    model.materialSlots.flatMap(({ slot, defaultMaterialId }) => {
      const overrideId = style.materialOverrides?.[slot];
      const surface =
        (overrideId ? catalog.surfaces.get(overrideId) : undefined) ??
        material ??
        catalog.surfaces.get(defaultMaterialId);
      return surface ? [[slot, surface]] : [];
    }),
  );
  return { ...volume, source, materialSlots };
}

export function splitVolumes(volumes: readonly (Viewer3DBox | Viewer3DModel)[]) {
  const boxes: Viewer3DBox[] = [];
  const models: Viewer3DModel[] = [];
  for (const volume of volumes) {
    if ('source' in volume) models.push(volume);
    else boxes.push(volume);
  }
  return { boxes, models };
}
