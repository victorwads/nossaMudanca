import { describe, expect, it, vi } from 'vitest';
import { syntheticPlan } from '../test/planFixture.js';
import {
  applyHomeImport,
  collectHomeImport,
  createHomeBundle,
  detectHomeImport,
  homeBundleModelSchema,
} from './homeBundle.js';

const plan = syntheticPlan();
const model = homeBundleModelSchema.parse({
  id: 'old-name',
  name: 'New name',
  defaultDims: { w: 1, d: 1, h: 1 },
  materialSlots: [{ slot: 'base', materialId: 'wood' }],
  parts: [{ slot: 'base', center: [0, 0.5, 0], size: { width: 1, height: 1, depth: 1 } }],
});
const bundle = createHomeBundle(plan, [model]);

describe('home bundle import', () => {
  it('detects package, native plans, models and reference lists by shape', () => {
    expect(detectHomeImport(bundle).kind).toBe('bundle');
    expect(detectHomeImport(plan).kind).toBe('plan');
    expect(detectHomeImport({ name: plan.name, rooms: plan.rooms, furniturePoses: {} }).kind).toBe(
      'invalid',
    );
    expect(detectHomeImport({ ...model, id: undefined })).toMatchObject({
      kind: 'model',
      model: { id: 'new-name' },
    });
    expect(detectHomeImport(plan.furniture).kind).toBe('ignored');
    expect(detectHomeImport([{}]).kind).toBe('unknown');
    expect(detectHomeImport({ ...bundle, version: 99 })).toMatchObject({
      kind: 'invalid',
      errors: [expect.stringMatching(/^version: /)],
    });
    expect(detectHomeImport({ ...bundle, models: [model, model] })).toMatchObject({
      kind: 'invalid',
      errors: [expect.stringContaining('models[1].id')],
    });
    expect(detectHomeImport({ ...model, id: 'cardboard-box' }).kind).toBe('invalid');
  });

  it('round-trips architecture, transport, model ids and embedded GLB payloads', () => {
    const complete = createHomeBundle(
      {
        ...plan,
        rooms: plan.rooms.map((r) => ({
          ...r,
          ceilingHeight: null,
          walls: [{ id: 'north', a: { x: 0, y: 0 }, b: { x: 4, y: 0 } }],
          openings: [{ wallId: 'north', type: 'door', offset: 1, width: 1, height: 2, sill: 0 }],
        })),
        furniture: plan.furniture.map((item) => ({ ...item, modelId: model.id })),
      },
      [model, { ...model, id: 'glb', parts: undefined, file: 'mesh.glb', glbBase64: 'Z2xURg==' }],
    );
    expect(detectHomeImport(JSON.parse(JSON.stringify(complete)))).toEqual({
      kind: 'bundle',
      bundle: complete,
    });
  });

  it('deduplicates combined exporter layouts and waits for models before saving a plan', async () => {
    const batch = collectHomeImport([
      { name: 'plan.json', document: { kind: 'plan', plan, warnings: [] } },
      { name: 'furniture.json', document: { kind: 'ignored' } },
      { name: 'model.json', document: { kind: 'model', model } },
      { name: 'home.json', document: { kind: 'bundle', bundle } },
    ]);
    expect(batch).toMatchObject({ plan, models: [model], ignored: 1, conflicts: [] });
    const order: string[] = [];
    await applyHomeImport(batch, {
      saveModels: async () => {
        await Promise.resolve();
        order.push('models');
      },
      savePlan: async () => {
        order.push('plan');
        await Promise.resolve();
      },
    });
    expect(order).toEqual(['models', 'plan']);
    const savePlan = vi.fn();
    await expect(
      applyHomeImport(batch, {
        savePlan,
        saveModels: () => Promise.reject(new Error('model write failed')),
      }),
    ).rejects.toThrow();
    expect(savePlan).not.toHaveBeenCalled();
  });

  it('reports competing plan or model definitions instead of applying a random file', () => {
    const batch = collectHomeImport([
      { name: 'a.json', document: { kind: 'bundle', bundle } },
      {
        name: 'b.json',
        document: {
          kind: 'bundle',
          bundle: {
            ...bundle,
            plan: { ...plan, name: 'Other' },
            models: [{ ...model, name: 'Other' }],
          },
        },
      },
    ]);
    expect(batch.conflicts).toEqual([
      { kind: 'plan', files: ['a.json', 'b.json'] },
      { kind: 'model', id: model.id, files: ['a.json', 'b.json'] },
    ]);
  });
});
