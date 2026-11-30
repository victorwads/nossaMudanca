import { describe, expect, it } from 'vitest';
import { boxModel, modelSlug, moveModelSchema, standardModels } from './moveModels.js';

describe('move models', () => {
  it('normalizes names and keeps exactly one standard model', () => {
    expect(modelSlug('  Bancáda da SÚÍTE -- 2  ')).toBe('bancada-da-suite-2');
    expect(modelSlug('💺')).toBeNull();
    expect(standardModels.map(({ id }) => id)).toEqual(['cardboard-box']);
    expect(moveModelSchema.safeParse(boxModel).success).toBe(true);
  });
  it('rejects unknown surfaces, tint on textured surfaces and invalid GLB paths', () => {
    for (const materialSlots of [
      [{ slot: 'body', materialId: 'missing' }],
      [{ slot: 'body', materialId: 'wood', color: '#ff0000' }],
    ]) {
      expect(moveModelSchema.safeParse({ ...boxModel, materialSlots }).success).toBe(false);
    }
    expect(
      moveModelSchema.safeParse({ ...boxModel, parts: undefined, file: '../secret.glb' })
        .success,
    ).toBe(false);
  });
});
