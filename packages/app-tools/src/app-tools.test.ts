import { describe, expect, it, vi } from 'vitest';
import {
  appTools,
  callAppTool,
  createJsonSchemaTools,
  formatBoxCode,
  notFound,
  parsePhotoPath,
  photoStoragePath,
  registerAppTools,
  sameName,
  type AppToolsPort,
} from './index.js';

const tool = (name: string) => appTools.find((candidate) => candidate.name === name)!;

function fakePort(overrides: Partial<AppToolsPort> = {}): AppToolsPort {
  const fail = () => Promise.reject(new Error('not stubbed'));
  return {
    listMoves: fail, listBoxes: fail, getBox: fail, createBox: fail, updateBox: fail,
    addItem: fail, updateItem: fail, removeItem: fail, listPhotos: fail,
    getPhotoImage: fail, setPhotoDescription: fail, uploadPhoto: fail,
    ...overrides,
  } as AppToolsPort;
}

describe('códigos e caminhos', () => {
  it('formata a sequência como CX-NNN', () => {
    expect(formatBoxCode(1)).toBe('CX-001');
    expect(formatBoxCode(42)).toBe('CX-042');
    expect(formatBoxCode(1000)).toBe('CX-1000');
    expect(() => formatBoxCode(0)).toThrow();
    expect(() => formatBoxCode(1.5)).toThrow();
  });

  it('interpreta caminhos de foto de caixa e de item', () => {
    expect(parsePhotoPath('moves/m1/boxes/CX-001/photos/p1')).toEqual({ moveId: 'm1', boxCode: 'CX-001', photoId: 'p1' });
    expect(parsePhotoPath('moves/m1/boxes/CX-001/items/i1/photos/p1')).toEqual({
      moveId: 'm1', boxCode: 'CX-001', itemId: 'i1', photoId: 'p1',
    });
    for (const bad of ['moves/m1/boxes/CX-001', 'moves/../boxes/CX-001/photos/p', 'x/moves/m/boxes/CX-001/photos/p', 'moves/m/boxes/BOX/photos/p'])
      expect(parsePhotoPath(bad)).toBeNull();
    expect(photoStoragePath({ moveId: 'm', boxCode: 'CX-002', itemId: 'i', photoId: 'p' }, 'image/jpeg')).toBe(
      'moves/m/boxes/CX-002/items/i/photos/p.jpg',
    );
  });

  it('compara nomes de itens como o app (acentos/maiúsculas)', () => {
    expect(sameName('  Panela   de Pressão', 'panela de pressao')).toBe(true);
    expect(sameName('Copo', 'Copos')).toBe(false);
  });
});

describe('callAppTool', () => {
  const ctx = { uid: 'alice' };

  it('valida a entrada antes de chamar a porta (inclusive refinements)', async () => {
    const listPhotos = vi.fn();
    const port = fakePort({ listPhotos });
    const result = await callAppTool(tool('list_photos'), port, ctx, { moveId: 'm', itemId: 'i' });
    expect(result.isError).toBe(true);
    expect(listPhotos).not.toHaveBeenCalled();
    const badCode = await callAppTool(tool('get_box'), port, ctx, { moveId: 'm', boxCode: '../x' });
    expect(badCode.isError).toBe(true);
  });

  it('aplica defaults e repassa o contexto', async () => {
    const addItem = vi.fn().mockResolvedValue({ id: 'i' });
    await callAppTool(tool('add_item'), fakePort({ addItem }), ctx, { moveId: 'm', boxCode: 'CX-001', name: 'Copo' });
    expect(addItem).toHaveBeenCalledWith(ctx, { moveId: 'm', boxCode: 'CX-001', name: 'Copo', quantity: 1 });
  });

  it('expõe erros de domínio e esconde erros internos', async () => {
    const onUnexpectedError = vi.fn();
    const domain = await callAppTool(tool('list_boxes'), fakePort({ listBoxes: () => Promise.reject(notFound('Mudança não encontrada.')) }), ctx, { moveId: 'm' });
    expect(domain).toEqual({ isError: true, content: [{ type: 'text', text: 'not_found: Mudança não encontrada.' }] });
    const internal = await callAppTool(tool('list_moves'), fakePort({ listMoves: () => Promise.reject(new Error('segredo')) }), ctx, {}, { onUnexpectedError });
    expect(JSON.stringify(internal)).not.toContain('segredo');
    expect(onUnexpectedError).toHaveBeenCalledOnce();
  });

  it('devolve bloco de imagem para get_photo_image', async () => {
    const getPhotoImage = vi.fn().mockResolvedValue({ photo: { id: 'p' }, base64: 'AAA', mimeType: 'image/png' });
    const result = await callAppTool(tool('get_photo_image'), fakePort({ getPhotoImage }), ctx, { path: 'moves/m/boxes/CX-001/photos/p' });
    expect(result.content[0]).toEqual({ type: 'image', data: 'AAA', mimeType: 'image/png' });
  });
});

describe('adaptadores', () => {
  it('registra todas as ferramentas num servidor MCP estrutural', () => {
    const registerTool = vi.fn();
    registerAppTools({ registerTool }, fakePort(), { uid: 'alice' });
    expect(registerTool.mock.calls.map((call) => call[0])).toEqual(appTools.map((t) => t.name));
    expect(new Set(appTools.map((t) => t.name)).size).toBe(appTools.length);
  });

  it('converte todos os schemas para JSON Schema (WebMCP)', () => {
    const tools = createJsonSchemaTools(fakePort(), { uid: 'alice' });
    for (const t of tools) expect(t.inputSchema.type).toBe('object');
    const upload = tools.find((t) => t.name === 'upload_photo')!;
    expect(upload.inputSchema.required).toEqual(expect.arrayContaining(['moveId', 'boxCode', 'base64', 'contentType']));
  });
});
