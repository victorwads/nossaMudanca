import { describe, expect, it, vi } from 'vitest';
import { boxModel, personalModelSchema } from '@nossa-mudanca/planner-core';
import { modelSource } from './service';
import { boxedVolume, splitVolumes } from './presentation';

describe('registered models', () => {
  it('renders the standard model locally with tintable cardboard and distinct tape', () => {
    const { models } = splitVolumes([
      boxedVolume({
        id: 'CX-001',
        position: [0, 0, 0],
        color: '#b03020',
        size: { width: 1, height: 1, depth: 1 },
      }),
    ]);
    expect(models[0]?.materialSlots?.body).toMatchObject({
      color: '#b03020',
      maps: { map: '/materials/cardboard.webp' },
    });
    expect(models[0]?.materialSlots?.tape?.color).not.toBe('#b03020');
  });
  it('resolves only a personal owner-scoped Storage path for a GLB', async () => {
    const download = vi.fn((path: string) => Promise.resolve(path));
    await expect(modelSource(boxModel, download)).resolves.toMatchObject({ type: 'procedural' });
    const glb = personalModelSchema.parse({
      ...boxModel,
      parts: undefined,
      file: 'furniture/my.glb',
    });
    await expect(modelSource({ ...glb, id: 'my', modelOwner: 'owner' }, download)).resolves.toEqual(
      {
        type: 'glb',
        url: 'users/owner/models/furniture/my.glb',
      },
    );
    await expect(
      modelSource(
        { ...glb, id: 'my', modelOwner: 'owner', file: '../private.glb', parts: undefined },
        download,
      ),
    ).rejects.toThrow();
    expect(download).toHaveBeenCalledTimes(1);
  });
});
