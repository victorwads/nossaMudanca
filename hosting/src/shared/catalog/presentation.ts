import { useEffect, useState } from 'react';
import type {
  Viewer3DBox,
  Viewer3DMaterial,
  Viewer3DModel,
  Viewer3DModelSource,
} from '@design/viewer3d';
import {
  getMaterial,
  materialColor,
  materials,
  type RegisteredMaterial,
} from '@nossa-mudanca/materials';
import {
  boxModel,
  BOX_MODEL_ID,
  standardModels,
  type RegisteredModel,
} from '@nossa-mudanca/planner-core';
import { getCatalogService } from './service';

const emptySources = new Map<string, Viewer3DModelSource>();
const emptyModels: readonly RegisteredModel[] = [];
interface CatalogData {
  models: readonly RegisteredModel[];
  sources: ReadonlyMap<string, Viewer3DModelSource>;
  status: 'loading' | 'ready' | 'error';
}
const offline: CatalogData = { models: emptyModels, sources: emptySources, status: 'ready' };
export function useCatalog(moveId?: string) {
  const [attempt, setAttempt] = useState(0);
  const [remote, setRemote] = useState<{ key: string; data: CatalogData }>();
  const key = JSON.stringify([moveId, attempt]);
  useEffect(() => {
    if (!moveId) return;
    const service = getCatalogService();
    if (!service) return;
    let active = true;
    const load = async () => {
      const { models } = await service.list(moveId);
      const sources = new Map<string, Viewer3DModelSource>();
      await Promise.all(
        models
          .filter((model) => model.file)
          .map(async (model) => {
            try {
              sources.set(model.id, await service.source(model, moveId));
            } catch {
              /* block when a file is unavailable */
            }
          }),
      );
      if (active) setRemote({ key, data: { models, sources, status: 'ready' } });
    };
    void load().catch(() => {
      if (active) setRemote({ key, data: { ...offline, status: 'error' } });
    });
    return () => {
      active = false;
    };
  }, [moveId, key]);
  const data = !moveId
    ? offline
    : remote?.key === key
      ? remote.data
      : { ...offline, status: 'loading' as const };
  return {
    state: { ...data, models: [...standardModels, ...data.models], materials },
    retry: () => setAttempt((n) => n + 1),
  };
}

export function viewerMaterial(material: RegisteredMaterial, tint?: string): Viewer3DMaterial {
  return { ...material, color: materialColor(material, tint) };
}

interface FurnitureStyle {
  modelId?: string | undefined;
  kind?: string;
  materialId?: string | undefined;
  materialOverrides?: Readonly<Record<string, string>> | undefined;
  color?: string | undefined;
}

export function styledVolume(
  box: Viewer3DBox,
  style: FurnitureStyle,
  catalog: CatalogData,
): Viewer3DBox | Viewer3DModel {
  const material = style.materialId ? getMaterial(style.materialId) : undefined;
  const volume = material ? { ...box, material: viewerMaterial(material, style.color) } : box;
  const modelId = style.modelId ?? (style.kind === 'box' ? BOX_MODEL_ID : '');
  const standardBox = modelId === BOX_MODEL_ID;
  const model = standardBox ? boxModel : catalog.models.find(({ id }) => id === modelId);
  if (!model) return volume;
  const source: Viewer3DModelSource | undefined = model.parts
    ? { type: 'procedural', parts: model.parts }
    : catalog.sources.get(model.id);
  if (!source) return volume;
  const materialSlots = Object.fromEntries(
    model.materialSlots.flatMap((slot) => {
      const overrideId = style.materialOverrides?.[slot.slot];
      const fallback = getMaterial(slot.materialId);
      const general = standardBox && slot.slot === 'tape' ? undefined : material;
      const surface = (overrideId ? getMaterial(overrideId) : undefined) ?? general ?? fallback;
      const tint =
        standardBox && slot.slot === 'body'
          ? style.color
          : 'color' in slot
            ? slot.color
            : undefined;
      return surface ? [[slot.slot, viewerMaterial(surface, tint)]] : [];
    }),
  );
  return { ...volume, source, materialSlots };
}

export function boxedVolume(box: Viewer3DBox) {
  return styledVolume(box, { kind: 'box', color: box.color }, offline);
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
