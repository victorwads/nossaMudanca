import { describe, expect, it, vi } from 'vitest';
import { createCatalogService } from './service';
import { CATALOG_COLLECTIONS, type CatalogMaterial } from './types';

const wood: CatalogMaterial = {
  id: 'wood',
  type: 'pbr',
  category: 'wood',
  name: 'Madeira',
  color: '#c87634',
  roughness: 0.53,
  metalness: 0,
  maps: { map: 'catalog/wood.png', normalMap: 'catalog/wood-normal.png' },
};

describe('catalog reader', () => {
  it('reads the explicit public collections and reports an offline snapshot', async () => {
    const read = vi.fn((path: string) =>
      Promise.resolve({
        rows:
          path === CATALOG_COLLECTIONS.materials
            ? [{ id: wood.id, data: { ...wood, id: 'wrong' } }]
            : [],
        fromCache: true,
      }),
    );
    const service = createCatalogService(read, vi.fn());
    await expect(service.list()).resolves.toEqual({
      models: [],
      materials: [wood],
      fromCache: true,
    });
    expect(read.mock.calls.flat()).toEqual([
      CATALOG_COLLECTIONS.models,
      CATALOG_COLLECTIONS.materials,
    ]);
  });

  it('shares asset resolution, allows retry after errors and never resolves private paths', async () => {
    const download = vi
      .fn<(path: string) => Promise<string>>()
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValue('https://example.test/wood.png');
    const service = createCatalogService(vi.fn(), download);
    await expect(service.assetUrl('moves/private')).rejects.toThrow();
    await expect(service.assetUrl('catalog/../private')).rejects.toThrow();
    const first = service.assetUrl('catalog/wood.png');
    expect(service.assetUrl('catalog/wood.png')).toBe(first);
    await expect(first).rejects.toThrow('offline');
    await expect(service.assetUrl('catalog/wood.png')).resolves.toBe(
      'https://example.test/wood.png',
    );
    expect(download).toHaveBeenCalledTimes(2);
  });

  it('preserves a color fallback and resolves both GLB and procedural model sources', async () => {
    const service = createCatalogService(vi.fn(), (path) =>
      path.endsWith('-normal.png')
        ? Promise.reject(new Error('offline'))
        : Promise.resolve(`https://example.test/${path}`),
    );
    await expect(service.viewerMaterial(wood)).resolves.toMatchObject({
      color: wood.color,
      maps: { map: 'https://example.test/catalog/wood.png' },
    });
    const model = {
      id: 'a',
      name: 'A',
      kind: 'chair',
      defaultDims: { w: 1, d: 1, h: 1 },
      materialSlots: [],
    };
    await expect(service.modelSource({ ...model, file: 'catalog/a.glb' })).resolves.toEqual({
      type: 'glb',
      url: 'https://example.test/catalog/a.glb',
    });
    await expect(service.modelSource({ ...model, parts: [] })).resolves.toEqual({
      type: 'procedural',
      parts: [],
    });
  });
});
