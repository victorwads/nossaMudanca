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
  normalizeModelReference,
  type ModelReference,
  standardModels,
  type RegisteredModel,
} from '@nossa-mudanca/planner-core';
import { getCatalogService } from './service';

const emptySources = new Map<string, Viewer3DModelSource>();
const emptyModels: readonly RegisteredModel[] = [];
const noReferences: readonly ModelReference[] = [];
export const modelChoice = (model: { id: string; modelOwner?: string }) =>
  JSON.stringify([model.modelOwner ?? 'default', model.id]);
interface CatalogData {
  models: readonly RegisteredModel[];
  sources: ReadonlyMap<string, Viewer3DModelSource>;
  status: 'loading' | 'ready' | 'error';
}
const offline: CatalogData = { models: emptyModels, sources: emptySources, status: 'ready' };

export function useCatalog(uid?: string, modelRefs = noReferences, listOwn = false) {
  const [attempt, setAttempt] = useState(0);
  const [remote, setRemote] = useState<{ key: string; data: CatalogData }>();
  const references = JSON.stringify(
    [
      ...new Set(
        modelRefs
          .map(normalizeModelReference)
          .flatMap(({ modelId, modelOwner }) =>
            modelId && modelOwner ? [modelChoice({ id: modelId, modelOwner })] : [],
          ),
      ),
    ].sort(),
  );
  const key = JSON.stringify([uid, references, listOwn, attempt]);
  const enabled = !!uid && (references !== '[]' || listOwn);
  useEffect(() => {
    if (!enabled || !uid) return;
    const service = getCatalogService();
    if (!service) return;
    let active = true;
    const load = async () => {
      const own = listOwn ? (await service.list(uid)).models : [];
      const seen = new Set(own.map(modelChoice));
      const shared = await Promise.all(
        (JSON.parse(references) as string[]).map(async (id) => {
          const [owner, slug] = JSON.parse(id) as [string, string];
          return !seen.has(id) ? service.read(owner, slug).catch(() => null) : null;
        }),
      );
      const personal = [...own, ...shared.filter((entry) => entry !== null)];
      const sources = new Map<string, Viewer3DModelSource>();
      await Promise.all(
        personal
          .filter((model) => model.file)
          .map(async (model) => {
            try {
              sources.set(modelChoice(model), await service.source(model));
            } catch {
              /* block when a file is unavailable */
            }
          }),
      );
      if (active) setRemote({ key, data: { models: personal, sources, status: 'ready' } });
    };
    void load().catch(() => {
      if (active) setRemote({ key, data: { ...offline, status: 'error' } });
    });
    return () => {
      active = false;
    };
  }, [enabled, uid, references, listOwn, key]);
  const data = !enabled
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

interface FurnitureStyle extends ModelReference {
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
  const ref = normalizeModelReference(style);
  const modelId = ref.modelId ?? (style.kind === 'box' ? BOX_MODEL_ID : '');
  const standardBox = !ref.modelOwner && modelId === BOX_MODEL_ID;
  const model = standardBox
    ? boxModel
    : catalog.models.find(({ id, modelOwner }) => id === modelId && modelOwner === ref.modelOwner);
  if (!model) return volume;
  const source: Viewer3DModelSource | undefined = model.parts
    ? { type: 'procedural', parts: model.parts }
    : catalog.sources.get(modelChoice(model));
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
