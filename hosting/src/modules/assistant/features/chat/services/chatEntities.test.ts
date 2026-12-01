import { describe, expect, it, vi } from 'vitest';
import { getRegisteredMaterial, listMaterials, type AppToolsPort } from '@nossa-mudanca/app-tools';
import { chatEntityPath } from '../models/chatEntityPath';
import { resolveChatEntities } from './chatEntityResolver';

describe('chat entity navigation', () => {
  it.each([
    [{ type: 'box', id: 'CX-001' }, '/boxes/CX-001'],
    [{ type: 'item', id: 'i1', boxCode: 'CX-001' }, '/boxes/CX-001/items/i1'],
    [{ type: 'truck', id: 'truck' }, '/transport'],
    [{ type: 'apartment', id: 'apartment' }, '/home'],
    [{ type: 'room', id: 'r1' }, '/home/floor-plan?room=r1'],
    [{ type: 'furniture', id: 'f1' }, '/home/furniture/f1'],
    [{ type: 'material', id: 'chrome' }, '/home/catalog?material=chrome'],
    [{ type: 'model', id: 'table' }, '/home/catalog?model=table'],
    [{ type: 'item', id: 'i1' }, null],
    [{ type: 'model', id: 'bad/id' }, null],
    [{ type: 'box', id: 'CX-001', url: 'https://example.org' }, null],
  ])('resolves a safe internal route (%o)', (ref, path) => {
    expect(chatEntityPath(ref)).toBe(path);
  });

  it('resolve as ligas de metal para o visualizador, ignorando referências desconhecidas', async () => {
    const ctx = { uid: 'u' };
    const { materials } = await listMaterials(ctx, { category: 'metal' });
    const port = { getMaterial: getRegisteredMaterial } as AppToolsPort;
    const refs = await resolveChatEntities(port, ctx, 'm1', [
      ...materials.map(({ id }) => ({ type: 'material' as const, id })),
      { type: 'material', id: 'missing' },
    ]);
    expect(refs.length).toBeGreaterThan(1);
    expect(refs.map(({ name }) => name)).toEqual(materials.map(({ name }) => name));
    expect(refs.map(({ entity }) => chatEntityPath(entity))).toEqual(
      materials.map(({ id }) => `/home/catalog?material=${id}`),
    );
  });

  it('verifica o dono do item sem reler a caixa para cada cartão', async () => {
    const getBox = vi
      .fn()
      .mockResolvedValue({ name: 'Cozinha', items: [{ id: 'i1', name: 'Prato' }] });
    const refs = await resolveChatEntities(
      { getBox } as unknown as AppToolsPort,
      { uid: 'u' },
      'm1',
      [
        { type: 'box', id: 'CX-001' },
        { type: 'item', id: 'i1', boxCode: 'CX-001' },
        { type: 'item', id: 'not-here', boxCode: 'CX-001' },
      ],
    );
    expect(getBox).toHaveBeenCalledTimes(1);
    expect(refs.map(({ name }) => name)).toEqual(['Cozinha', 'Prato']);
  });
});
