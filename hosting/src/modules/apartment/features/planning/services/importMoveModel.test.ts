import { beforeEach, expect, it, vi } from 'vitest';
import { importMoveModels } from './importMoveModel';
const { list, save, writeAsset } = vi.hoisted(() => ({
  list: vi.fn(),
  save: vi.fn(),
  writeAsset: vi.fn(),
}));
vi.mock('@/shared/catalog', () => ({
  getCatalogService: () => ({ list, import: save, writeAsset }),
}));
beforeEach(() => {
  vi.clearAllMocks();
  list.mockResolvedValue({ models: [{ id: 'taken' }] });
});
it('imports v2 or legacy models without changing stored IDs or replacing duplicates', async () => {
  const fields = {
    name: 'New name',
    materialSlots: [{ slot: 'body', materialId: 'wood' }],
    file: 'mesh.glb',
  };
  const v2 = {
    ...fields,
    format: 'nossa-mudanca/model',
    version: 2,
    id: 'stable-id',
    defaultDimensions: { width: 1, depth: 2, height: 3 },
    glbBase64: 'Z2xURg==',
  };
  const old = { ...fields, defaultDims: { w: 1, d: 2, h: 3 } };
  const files = [v2, old, { ...v2, id: 'taken' }, { ...v2, units: 'cm' }].map(
    (value, i) => new File([JSON.stringify(value)], String(i) + '.json'),
  );
  expect(await importMoveModels(files, 'move')).toEqual({
    created: 2,
    duplicates: ['2.json'],
    invalid: ['3.json'],
    failed: [],
  });
  expect(save).toHaveBeenCalledWith(
    'move',
    'stable-id',
    expect.objectContaining({
      defaultDims: old.defaultDims,
      file: expect.stringContaining('imports/') as unknown,
    }),
    'absent',
  );
  expect(save).toHaveBeenCalledWith('move', 'new-name', expect.anything(), 'absent');
  expect(writeAsset).toHaveBeenCalledTimes(1);
});
