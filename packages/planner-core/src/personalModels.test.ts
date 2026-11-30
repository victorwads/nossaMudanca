import { describe, expect, it } from 'vitest';
import { boxModel, modelSlug, personalModelSchema, standardModels } from './personalModels.js';
import { furnitureSchema } from './schemas.js';

describe('personal models', () => {
  it('normalizes names and keeps exactly one standard model', () => {
    expect(modelSlug('  Bancáda da SÚÍTE -- 2  ')).toBe('bancada-da-suite-2');
    expect(modelSlug('💺')).toBeNull();
    expect(standardModels.map(({ id }) => id)).toEqual(['cardboard-box']);
    expect(personalModelSchema.safeParse(boxModel).success).toBe(true);
  });
  it('rejects unknown surfaces, tint on textured surfaces and invalid GLB paths', () => {
    for (const materialSlots of [
      [{ slot: 'body', materialId: 'missing' }],
      [{ slot: 'body', materialId: 'wood', color: '#ff0000' }],
    ]) {
      expect(personalModelSchema.safeParse({ ...boxModel, materialSlots }).success).toBe(false);
    }
    expect(
      personalModelSchema.safeParse({ ...boxModel, parts: undefined, file: '../secret.glb' })
        .success,
    ).toBe(false);
  });
  it('normalizes the old qualified model ID without changing standard ones', () => {
    const base = {
      id: 'f',
      name: 'Shelf',
      kind: 'furniture',
      w: 1,
      d: 1,
      h: 1,
      x: 0,
      z: 0,
      rotation: 0,
    };
    expect(furnitureSchema.parse({ ...base, modelId: 'alice:shelf' })).toMatchObject({
      modelId: 'shelf',
      modelOwner: 'alice',
    });
    expect(furnitureSchema.parse({ ...base, modelId: 'shelf', modelOwner: 'bob' })).toMatchObject({
      modelId: 'shelf',
      modelOwner: 'bob',
    });
    expect(
      furnitureSchema.parse({ ...base, modelId: 'cardboard-box', modelOwner: 'default' }),
    ).not.toHaveProperty('modelOwner');
  });
});
