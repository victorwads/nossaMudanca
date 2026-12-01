import { describe, expect, it } from 'vitest';
import { appTools, callAppTool, listMaterials, getRegisteredMaterial, modelLists, planEdits, furnitureSearchEntry, matchFurniture, type AppToolsPort } from './index.js';

const tool = (name: string) => appTools.find((candidate) => candidate.name === name)!;
const ctx = { uid: 'alice' };
const plan = { name: 'Casa', rooms: [{ id: 'sala', name: 'Sala', kind: 'living', x: 0, y: 0, width: 4, depth: 3 }], furniture: [] };

describe('contrato v2 das ferramentas home_*', () => {
  it('home_upsert_furniture aceita dimensions e o formato legado w/d/h, e exige medidas', async () => {
    const seen: unknown[] = [];
    const port = { upsertFurniture: async (_c: unknown, input: unknown) => (seen.push(input), {}) } as unknown as AppToolsPort;
    const base = { moveId: 'm', name: 'Sofá' };
    expect((await callAppTool(tool('home_upsert_furniture'), port, ctx, { ...base, dimensions: { width: 2, depth: 0.9, height: 0.8 } })).isError).toBeFalsy();
    expect((await callAppTool(tool('home_upsert_furniture'), port, ctx, { ...base, w: 2, d: 0.9, h: 0.8, rotation: 90 })).isError).toBeFalsy();
    expect((await callAppTool(tool('home_upsert_furniture'), port, ctx, { ...base, w: 2 })).isError).toBe(true);
    expect(seen).toHaveLength(2);
  });

  it('planEdits devolve móvel em metros no formato novo, sem campos legados', () => {
    const added = planEdits.upsertFurniture({ moveId: 'm', name: 'Sofá', kind: 'furniture', dimensions: { width: 2, depth: 0.9, height: 0.8 }, roomId: 'sala' } as never, 'f1')(plan as never);
    expect(added.result).toMatchObject({ id: 'f1', dimensions: { width: 2, depth: 0.9, height: 0.8 }, rotationDegrees: 0, x: 2, z: 1.5 });
    expect(added.result).not.toHaveProperty('w');
    expect(added.result).not.toHaveProperty('rotation');
    const legacy = planEdits.upsertFurniture({ moveId: 'm', name: 'Mesa', kind: 'furniture', w: 1, d: 1, h: 0.7, rotation: 90 } as never, 'f2')(plan as never);
    expect(legacy.result).toMatchObject({ dimensions: { width: 1, depth: 1, height: 0.7 }, rotationDegrees: 90 });
    expect(() => planEdits.upsertFurniture({ moveId: 'm', name: 'X', kind: 'furniture' } as never, 'f3')(plan as never)).toThrow();
    const updated = planEdits.upsertFurniture({ moveId: 'm', id: 'f1', dimensions: { depth: 1 }, rotationDegrees: 45, materialOverrides: { body: 'matte-plastic' } } as never, 'unused')(added.plan);
    expect(updated.result).toMatchObject({ dimensions: { width: 2, depth: 1, height: 0.8 }, rotationDegrees: 45 });
  });

  it('busca de móveis, modelos e materiais usam unidades explícitas', async () => {
    const { result } = planEdits.upsertFurniture({ moveId: 'm', name: 'Sofá', kind: 'furniture', dimensions: { width: 2, depth: 0.9, height: 0.8 } } as never, 'f1')(plan as never);
    const entry = furnitureSearchEntry({ ...(result as object), w: 2, d: 0.9, h: 0.8, rotation: 0 } as never, 'Sala');
    expect(entry).toMatchObject({ roomName: 'Sala', dimensions: { width: 2, depth: 0.9, height: 0.8 } });
    expect(entry).not.toHaveProperty('dimensionsCm');
    expect(matchFurniture(entry, '200 × 90')).toBe(true);
    const { standard } = modelLists([]);
    expect(standard[0]).toHaveProperty('defaultDimensions.width');
    expect(standard[0]).not.toHaveProperty('defaultDims');
    const { materials } = await listMaterials(ctx, {});
    expect(materials[0]).toHaveProperty('indexOfRefraction');
    expect(materials[0]).not.toHaveProperty('ior');
    expect((await getRegisteredMaterial(ctx, { materialId: materials[0]!.id })).material).toHaveProperty('thicknessMeters');
  });

  it('home_upsert_model aceita defaultDimensions e o formato legado defaultDims', async () => {
    const received: unknown[] = [];
    const port = { upsertModel: async (_c: unknown, input: unknown) => (received.push(input), {}) } as unknown as AppToolsPort;
    const model = { name: 'Caixa', materialSlots: [{ slot: 'body', materialId: 'matte-plastic' }], parts: [{ slot: 'body', center: [0, 0.5, 0], size: { width: 1, height: 1, depth: 1 } }] };
    for (const dims of [{ defaultDimensions: { width: 0.4, depth: 0.3, height: 0.2 } }, { defaultDims: { w: 0.4, d: 0.3, h: 0.2 } }]) {
      const result = await callAppTool(tool('home_upsert_model'), port, ctx, { moveId: 'm', model: { ...model, ...dims } });
      expect(result.isError).toBeFalsy();
    }
    expect(received.map((r) => (r as { model: { defaultDims: unknown } }).model.defaultDims)).toEqual([{ w: 0.4, d: 0.3, h: 0.2 }, { w: 0.4, d: 0.3, h: 0.2 }]);
  });
});
