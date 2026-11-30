import { describe, expect, it } from 'vitest';
import {
  createHomeBundle,
  createHomeFile,
  createModelFile,
  detectHomeImport,
  homeBundleModelSchema,
  collectHomeImport,
  type ImportFile,
} from './homeBundle.js';
import { createPlanFile, PLAN_FORMAT } from './portable.js';
import { syntheticPlan } from '../test/planFixture.js';

const model = homeBundleModelSchema.parse({
  id: 'stable-id',
  name: 'Renamed',
  defaultDims: { w: 1, d: 2, h: 3 },
  materialSlots: [{ slot: 'body', defaultMaterialId: 'wood' }],
  file: 'piece.glb',
  glbBase64: 'Z2xURg==',
});
const old = syntheticPlan();
const stored = {
  ...old,
  updatedBy: 'private-uid',
  material: { name: 'floor', sawKerf: 0.3 },
  rooms: old.rooms.map((r) => ({ ...r, gridShift: 0.4, ceilingHeight: null })),
  furniture: old.furniture.map((f) => ({ ...f, modelId: model.id })),
};
describe('portable files', () => {
  it('preserves existing storage and v1 backups; only public exports omit private state', () => {
    const backup = createHomeBundle(stored, [model]);
    expect(detectHomeImport(backup)).toMatchObject({ kind: 'bundle', bundle: { plan: stored } });
    const file = createHomeFile(stored, [model]);
    const text = JSON.stringify(file);
    for (const field of [
      'source',
      'material',
      'gridShift',
      'updatedBy',
      'defaultDims',
      'w',
      'rotation',
    ])
      expect(text).not.toContain(JSON.stringify(field) + ':');
    expect(file).toMatchObject({
      version: 2,
      units: 'meters',
      models: [{ id: 'stable-id', defaultDimensions: { width: 1, depth: 2, height: 3 } }],
    });
    const files: ImportFile[] = [
      file,
      createPlanFile(stored),
      createModelFile(model),
      file.plan.furniture,
    ].map((value, i) => {
      const document = detectHomeImport(JSON.parse(JSON.stringify(value)));
      if (document.kind === 'invalid' || document.kind === 'unknown')
        throw Error(JSON.stringify(document));
      return { name: String(i), document };
    });
    expect(collectHomeImport(files)).toMatchObject({
      conflicts: [],
      ignored: 1,
      models: [model],
      plan: { furniture: stored.furniture, rooms: [{ ceilingHeight: null }] },
    });
  });
  it('imports a minimal file with safe defaults and reports paths in user coordinates', () => {
    const plan = {
      format: PLAN_FORMAT,
      version: 2,
      name: 'Home',
      rooms: [{ id: 'living', name: 'Living', width: 4, depth: 3 }],
    };
    expect(detectHomeImport(plan)).toMatchObject({
      kind: 'plan',
      plan: { rooms: [{ kind: 'living', x: 0, y: 0 }], furniture: [] },
    });
    expect(detectHomeImport({ ...plan, units: 'cm' })).toMatchObject({
      kind: 'invalid',
      errors: [expect.stringContaining('units:')],
    });
    expect(
      detectHomeImport({
        ...plan,
        furniture: [{ id: 'chair', name: 'Chair', dimensions: { width: 0, depth: 1, height: 1 } }],
      }),
    ).toMatchObject({
      kind: 'invalid',
      errors: [expect.stringContaining('furniture[0].dimensions.width')],
    });
    expect(detectHomeImport({ ...plan, version: 3 })).toMatchObject({
      kind: 'invalid',
      errors: [expect.stringContaining('version:')],
    });
    expect(detectHomeImport({ ...plan, format: 'other' })).toMatchObject({
      kind: 'invalid',
      errors: [expect.stringContaining('format:')],
    });
  });
});
