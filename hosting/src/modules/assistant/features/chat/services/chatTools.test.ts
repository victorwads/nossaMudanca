import { describe, expect, it, vi } from 'vitest';
import { collectChatMedia } from '../models/chatMedia';
import { formatToolResult } from '../models/chatEntry';
import { createChatTools, toToolResponse } from './chatTools';
import { toGeminiContents } from './firebaseAiChatProvider';

const box = 'moves/m1/boxes/CX-001';
const photo = `${box}/items/i1/photos/p1`;
const audio = `${box}/audios/a1`;

describe('toToolResponse', () => {
  it('separa previews e pixels do JSON serializável', () => {
    const pixels = { mimeType: 'image/jpeg', data: 'AAAA' };
    const output = toToolResponse(
      {
        content: [
          { type: 'image', ...pixels },
          { type: 'text', text: JSON.stringify({ path: photo, url: 'token' }) },
        ],
      },
      'm1',
    );
    expect(output).toEqual({
      response: { result: { path: photo } },
      media: [{ kind: 'photo', path: photo }],
      image: pixels,
    });
    const audioOutput = toToolResponse(
      {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ path: audio, transcript: 'aqui', base64: 'payload' }),
          },
        ],
      },
      'm1',
    );
    expect(audioOutput.response).toEqual({ result: { path: audio, transcript: 'aqui' } });
    expect(audioOutput.media?.[0]).toEqual({ kind: 'audio', path: audio });
    expect(
      toToolResponse({ isError: true, content: [{ type: 'text', text: 'not_found' }] }, 'm1'),
    ).toEqual({ response: { error: 'not_found' } });
  });

  it('reconhece mídia da busca e fotos aninhadas da caixa, sem duplicar ou misturar mudanças', () => {
    expect(
      collectChatMedia(
        {
          code: 'CX-001',
          name: 'Cozinha',
          hits: [{ path: audio, snippet: 'Louça' }, { path: 'moves/m2/boxes/CX-001/audios/a1' }],
          items: [{ id: 'i1', name: 'Prato', photos: [{ path: photo }, { path: photo }] }],
        },
        'm1',
      ),
    ).toEqual([
      { kind: 'audio', path: audio, boxName: 'Cozinha', excerpt: 'Louça' },
      { kind: 'photo', path: photo, boxName: 'Cozinha', itemName: 'Prato' },
    ]);
  });

  it('valida caminho, permissões do resolver e destaques da mudança aberta', async () => {
    const resolveMedia = vi.fn().mockResolvedValue({ url: 'token', text: 'Aqui' });
    const port = { resolveMedia } as unknown as Parameters<typeof createChatTools>[0];
    const show = createChatTools(port, { uid: 'u' }, 'm1').find(
      (tool) => tool.declaration.name === 'assistant_show_audio',
    )!;
    expect((await show.execute({ path: photo })).response).toHaveProperty('error');
    expect((await show.execute({ path: audio.replace('/m1/', '/m2/') })).response).toHaveProperty(
      'error',
    );
    expect(resolveMedia).not.toHaveBeenCalled();
    expect(await show.execute({ path: audio, caption: 'Escute' })).toEqual({
      response: { result: { shown: true, path: audio } },
      media: [{ kind: 'audio', path: audio, caption: 'Escute' }],
    });
  });

  it('formata JSON completo e limita somente payloads extremos', () => {
    const result = { result: { text: 'x'.repeat(2000) } };
    expect(JSON.parse(formatToolResult(result))).toEqual(result);
    expect(formatToolResult({ result: 'x'.repeat(70_000) })).toHaveLength(64_001);
    expect(JSON.parse(formatToolResult({ error: 'falhou' }))).toEqual({ error: 'falhou' });
  });
});

describe('toGeminiContents', () => {
  it('anexa inlineData à resposta da função sem colocar pixels no JSON', () => {
    const image = { mimeType: 'image/jpeg', data: 'AAAA' };
    const response = { result: { path: photo } };
    expect(
      toGeminiContents(
        [{ role: 'tool', results: [{ id: 'c1', name: 'boxes_get_photo_image', response }] }],
        new Map([['c1', image]]),
      ),
    ).toEqual([
      {
        role: 'function',
        parts: [
          {
            type: 'functionResponse',
            functionResponse: {
              id: 'c1',
              name: 'boxes_get_photo_image',
              response,
              parts: [{ type: 'inlineData', inlineData: image }],
            },
          },
        ],
      },
    ]);
  });

  it('monta usuário, modelo (cru ou montado) e respostas de função', () => {
    const raw = {
      role: 'model',
      parts: [{ type: 'functionCall', functionCall: { name: 'x', args: {} } }],
    };
    expect(
      toGeminiContents([
        { role: 'user', text: 'oi' },
        { role: 'assistant', text: '', toolCalls: [{ id: 'c', name: 'x', args: {} }], raw },
        { role: 'tool', results: [{ id: 'call-local', name: 'x', response: { result: 1 } }] },
        { role: 'assistant', text: 'pronto', toolCalls: [] },
      ]),
    ).toEqual([
      { role: 'user', parts: [{ type: 'text', text: 'oi' }] },
      raw,
      {
        role: 'function',
        parts: [
          { type: 'functionResponse', functionResponse: { name: 'x', response: { result: 1 } } },
        ],
      },
      { role: 'model', parts: [{ type: 'text', text: 'pronto' }] },
    ]);
  });
});
