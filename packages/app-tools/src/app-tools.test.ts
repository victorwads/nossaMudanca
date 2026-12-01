import { describe, expect, it, vi } from 'vitest';
import {
  appTools,
  callAppTool,
  createJsonSchemaTools,
  formatBoxCode,
  notFound,
  parentBoxProblem,
  parseAudioPath,
  parsePhotoPath,
  photoStoragePath,
  registerAppPrompts,
  registerAppTools,
  sameName,
  type AppToolsPort,
} from './index.js';

const tool = (name: string) => appTools.find((candidate) => candidate.name === name)!;

function fakePort(overrides: Partial<AppToolsPort> = {}): AppToolsPort {
  const fail = () => Promise.reject(new Error('not stubbed'));
  return new Proxy(overrides, {
    get: (target, key) => (target as Record<string | symbol, unknown>)[key] ?? fail,
  }) as AppToolsPort;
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
    expect(parseAudioPath('moves/m1/boxes/CX-002/audios/a1')).toEqual({ moveId: 'm1', boxCode: 'CX-002', audioId: 'a1' });
    expect(parseAudioPath('moves/m1/boxes/CX-002/items/i/audios/a1')).toBeNull();
    expect(photoStoragePath({ moveId: 'm', boxCode: 'CX-002', itemId: 'i', photoId: 'p' }, 'image/jpeg')).toBe(
      'moves/m/boxes/CX-002/items/i/photos/p.jpg',
    );
  });

  it('caixa dentro de caixa: recusa a própria caixa e ciclos', () => {
    const parents: Record<string, string | null> = { 'CX-001': null, 'CX-002': 'CX-001', 'CX-003': 'CX-002', 'CX-009': 'CX-009' };
    const parentOf = (code: string) => parents[code];
    expect(parentBoxProblem('CX-001', null, parentOf)).toBeNull();
    expect(parentBoxProblem('CX-001', 'CX-001', parentOf)).toBe('self');
    expect(parentBoxProblem('CX-001', 'CX-003', parentOf)).toBe('cycle');
    expect(parentBoxProblem('CX-001', 'CX-002', parentOf)).toBe('cycle');
    expect(parentBoxProblem('CX-003', 'CX-001', parentOf)).toBeNull();
    expect(parentBoxProblem('CX-004', 'CX-003', parentOf)).toBeNull();
    // Dados já corrompidos (laço sem a caixa) não travam.
    expect(parentBoxProblem('CX-001', 'CX-009', parentOf)).toBeNull();
  });

  it('compara nomes de itens como o app (acentos/maiúsculas)', () => {
    expect(sameName('  Panela   de Pressão', 'panela de pressao')).toBe(true);
    expect(sameName('Copo', 'Copos')).toBe(false);
  });
});

describe('callAppTool', () => {
  const ctx = { uid: 'alice' };

  it('valida a entrada antes de chamar a porta (inclusive refinements)', async () => {
    const listMedia = vi.fn();
    const port = fakePort({ listMedia });
    const result = await callAppTool(tool('boxes_list_media'), port, ctx, { moveId: 'm', itemId: 'i' });
    expect(result.isError).toBe(true);
    expect(listMedia).not.toHaveBeenCalled();
    const badCode = await callAppTool(tool('boxes_get_box'), port, ctx, { moveId: 'm', boxCode: '../x' });
    expect(badCode.isError).toBe(true);
  });

  it('boxes_update_box aceita parentBoxCode string ou null e recusa código inválido', async () => {
    const updateBox = vi.fn().mockResolvedValue({ code: 'CX-002' });
    const port = fakePort({ updateBox });
    expect((await callAppTool(tool('boxes_update_box'), port, ctx, { moveId: 'm', boxCode: 'CX-002', parentBoxCode: 'CX-001' })).isError).toBeFalsy();
    expect((await callAppTool(tool('boxes_update_box'), port, ctx, { moveId: 'm', boxCode: 'CX-002', parentBoxCode: null })).isError).toBeFalsy();
    expect(updateBox).toHaveBeenNthCalledWith(1, ctx, { moveId: 'm', boxCode: 'CX-002', parentBoxCode: 'CX-001' });
    expect(updateBox).toHaveBeenNthCalledWith(2, ctx, { moveId: 'm', boxCode: 'CX-002', parentBoxCode: null });
    const bad = await callAppTool(tool('boxes_update_box'), port, ctx, { moveId: 'm', boxCode: 'CX-002', parentBoxCode: 'caixa' });
    expect(bad.isError).toBe(true);
    expect(updateBox).toHaveBeenCalledTimes(2);
  });

  it('aplica o mesmo patch em lote, retorna falha por caixa e valida as alternativas', async () => {
    const updateBox = vi.fn().mockResolvedValueOnce({ code: 'CX-001', labeled: true })
      .mockRejectedValueOnce(notFound('Caixa ausente')).mockResolvedValueOnce({ code: 'CX-002', labeled: true });
    const port = fakePort({ updateBox });
    const update = (args: Record<string, unknown>) => callAppTool(tool('boxes_update_box'), port, ctx, { moveId: 'm', ...args });
    const result = await update({ boxCodes: ['CX-001', 'CX-999', 'CX-002'], labeled: true });
    expect(result.content).toEqual([{ type: 'text', text: JSON.stringify({
      updated: [{ code: 'CX-001', labeled: true }, { code: 'CX-002', labeled: true }],
      errors: [{ boxCode: 'CX-999', code: 'not_found', message: 'Caixa ausente' }],
    }) }]);
    expect(updateBox.mock.calls).toEqual(['CX-001', 'CX-999', 'CX-002'].map((boxCode) => [ctx, { moveId: 'm', boxCode, labeled: true }]));
    for (const args of [{}, { boxCodes: [] }, { boxCodes: Array(101).fill('CX-001') }, { boxCode: 'CX-001', boxCodes: ['CX-002'] }]) {
      expect((await update(args)).isError).toBe(true);
    }
    expect(updateBox).toHaveBeenCalledTimes(3);
  });

  it('aplica defaults e repassa o contexto', async () => {
    const upsertItem = vi.fn().mockResolvedValue({ id: 'i' });
    await callAppTool(tool('boxes_upsert_item'), fakePort({ upsertItem }), ctx, { moveId: 'm', boxCode: 'CX-001', name: 'Copo' });
    expect(upsertItem).toHaveBeenCalledWith(ctx, { moveId: 'm', boxCode: 'CX-001', name: 'Copo' });
  });

  it('expõe erros de domínio e esconde erros internos', async () => {
    const onUnexpectedError = vi.fn();
    const domain = await callAppTool(tool('boxes_list_boxes'), fakePort({ listBoxes: () => Promise.reject(notFound('Mudança não encontrada.')) }), ctx, { moveId: 'm' });
    expect(domain).toEqual({ isError: true, content: [{ type: 'text', text: 'not_found: Mudança não encontrada.' }] });
    const internal = await callAppTool(tool('move_list'), fakePort({ listMoves: () => Promise.reject(new Error('segredo')) }), ctx, {}, { onUnexpectedError });
    expect(JSON.stringify(internal)).not.toContain('segredo');
    expect(onUnexpectedError).toHaveBeenCalledOnce();
  });

  it('devolve metadados e conteúdo somente quando pedido', async () => {
    const getMedia = vi.fn().mockResolvedValueOnce({ type: 'photo', media: { id: 'p', url: 'temporary' }, image: { data: 'AAA', mimeType: 'image/png' } }).mockResolvedValueOnce({ type: 'photo', media: { id: 'p', url: 'temporary' } }).mockResolvedValueOnce({ type: 'audio', media: { id: 'a', url: 'temporary', base64: 'YQ==' } });
    const port = fakePort({ getMedia });
    const path = 'moves/m/boxes/CX-001/photos/p';
    const image = await callAppTool(tool('boxes_get_media'), port, ctx, { type: 'photo', path, includeContent: true });
    expect(image.content).toEqual([{ type: 'image', data: 'AAA', mimeType: 'image/png' }, { type: 'text', text: '{"type":"photo","id":"p","url":"temporary"}' }]);
    expect((await callAppTool(tool('boxes_get_media'), port, ctx, { type: 'photo', path })).content).toEqual(image.content.slice(1));
    expect(getMedia).toHaveBeenNthCalledWith(2, ctx, { type: 'photo', path, includeContent: false });
    const audio = await callAppTool(tool('boxes_get_media'), port, ctx, { type: 'audio', path: 'moves/m/boxes/CX-001/audios/a', includeContent: true });
    expect(audio.content).toEqual([{ type: 'text', text: '{"type":"audio","id":"a","url":"temporary","base64":"YQ=="}' }]);
  });
});

describe('adaptadores', () => {
  it('registra todas as ferramentas num servidor MCP estrutural', () => {
    const registerTool = vi.fn();
    registerAppTools({ registerTool }, fakePort(), { uid: 'alice' });
    expect(registerTool.mock.calls.map((call) => call[0])).toEqual(appTools.map((t) => t.name));
    expect(new Set(appTools.map((t) => t.name)).size).toBe(appTools.length);
  });

  it('registra o prompt processar_midias_pendentes com o moveId no texto', () => {
    const registerPrompt = vi.fn();
    registerAppPrompts({ registerPrompt });
    const [name, config, handler] = registerPrompt.mock.calls[0];
    expect(name).toBe('processar_midias_pendentes');
    expect(Object.keys(config.argsSchema)).toEqual(['moveId']);
    const text = handler({ moveId: 'abc' }).messages[0].content.text as string;
    const mentioned = text.match(/\b(?:move|boxes|home|truck)_[a-z_]+\b/g) ?? [];
    expect([...new Set(mentioned)]).toEqual([
      'boxes_list_pending_media', 'boxes_get_media', 'boxes_set_media_text',
      'boxes_list_pending_review', 'boxes_mark_reviewed',
    ]);
    for (const name of mentioned) expect(appTools.some((tool) => tool.name === name)).toBe(true);
    expect(text).toContain('abc');
    expect(text).toContain('string vazia');
  });

  it('não existe ferramenta de exclusão de mudança', () => {
    const names = appTools.map((t) => t.name);
    expect(names.filter((name) => name.startsWith('boxes_remove_'))).toEqual(['boxes_remove_item']);
    expect(names.filter((name) => name.startsWith('move_')).sort()).toEqual(['move_get', 'move_list', 'move_upsert']);
  });

  it('valida truck_update_config e caminhos de áudio', async () => {
    const updateTruckConfig = vi.fn();
    const empty = await callAppTool(tool('truck_update_config'), fakePort({ updateTruckConfig }), { uid: 'a' }, { moveId: 'm' });
    expect(empty.isError).toBe(true);
    const badAudio = await callAppTool(tool('boxes_get_media'), fakePort(), { uid: 'a' }, { type: 'audio', path: 'moves/m/boxes/CX-001/photos/p' });
    expect(badAudio.isError).toBe(true);
    expect(updateTruckConfig).not.toHaveBeenCalled();
  });

  it('converte todos os schemas para JSON Schema (WebMCP)', () => {
    const tools = createJsonSchemaTools(fakePort(), { uid: 'alice' });
    for (const t of tools) expect(t.inputSchema.type).toBe('object');
    const upload = tools.find((t) => t.name === 'boxes_upload_photo')!;
    expect(upload.inputSchema.required).toEqual(expect.arrayContaining(['boxCode', 'base64', 'contentType']));
    // moveId is optional: callAppTool resolves the current or most recent move.
    expect(upload.inputSchema.required).not.toContain('moveId');
  });

  it('resolve moveId omitido ou "active" para a mudança atual ou a mais recente', async () => {
    const getMove = vi.fn((_ctx: unknown, input: { moveId: string }) => Promise.resolve({ id: input.moveId }));
    const listMoves = vi.fn(() =>
      Promise.resolve({
        moves: [
          { id: 'old', updatedAt: '2026-01-01T00:00:00Z' },
          { id: 'recent', updatedAt: '2026-11-30T00:00:00Z' },
        ],
      }),
    );
    const port = fakePort({ getMove, listMoves });
    const get = tool('move_get');
    await callAppTool(get, port, { uid: 'alice', currentMoveId: 'open' }, { moveId: 'active' });
    expect(getMove).toHaveBeenLastCalledWith(expect.anything(), { moveId: 'open' });
    await callAppTool(get, port, { uid: 'alice' }, {});
    expect(getMove).toHaveBeenLastCalledWith(expect.anything(), { moveId: 'recent' });
    await callAppTool(get, port, { uid: 'alice' }, { moveId: 'explicit' });
    expect(getMove).toHaveBeenLastCalledWith(expect.anything(), { moveId: 'explicit' });
  });
});
