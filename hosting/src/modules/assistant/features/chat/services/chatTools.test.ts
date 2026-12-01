import { describe, expect, it, vi } from 'vitest';
import { presentationOf } from '../models/chatPresentation';
import type { ChatEntry } from '../models/chatEntry';
import { formatToolResult } from '../models/chatEntry';
import { createChatTools, toToolResponse } from './chatTools';
import { toGeminiContents } from './firebaseAiChatProvider';

const box = 'moves/m1/boxes/CX-001';
const photo = `${box}/items/i1/photos/p1`;
const audio = `${box}/audios/a1`;

it('uses the shared destructive annotation instead of requiring confirmation for every write', () => {
  const tools = createChatTools({} as Parameters<typeof createChatTools>[0], { uid: 'u' }, 'm1');
  expect(
    tools
      .filter((tool) => tool.needsConfirmation)
      .map((tool) => tool.declaration.name)
      .sort(),
  ).toEqual([
    'boxes_remove_audio',
    'boxes_remove_box',
    'boxes_remove_item',
    'boxes_remove_photo',
    'home_remove_furniture',
  ]);
});

describe('toToolResponse', () => {
  it('passes the model’s pixels separately and never attaches cards to a data tool', () => {
    const image = { mimeType: 'image/jpeg', data: 'AAAA' };
    const result = toToolResponse({
      content: [
        { type: 'image', ...image },
        { type: 'text', text: JSON.stringify({ path: photo, url: 'token' }) },
      ],
    });
    expect(result).toEqual({ response: { result: { path: photo } }, image });
    const audioResult = toToolResponse({
      content: [
        {
          type: 'text',
          text: JSON.stringify({ path: audio, transcript: 'aqui', base64: 'payload' }),
        },
      ],
    });
    expect(audioResult).toEqual({ response: { result: { path: audio, transcript: 'aqui' } } });
  });

  it('uses only ui_show for mixed selections and keeps order and captions', async () => {
    const readMediaReference = vi.fn().mockResolvedValue(undefined);
    const readBoxReference = vi.fn().mockResolvedValue('Cozinha');
    const port = { readMediaReference, readBoxReference } as unknown as Parameters<
      typeof createChatTools
    >[0];
    const tools = createChatTools(port, { uid: 'u' }, 'm1');
    expect(tools.some(({ declaration }) => declaration.name.startsWith('assistant_show_'))).toBe(
      false,
    );
    const show = tools.find(({ declaration }) => declaration.name === 'ui_show')!;
    expect(show.needsConfirmation).toBe(false);
    const result = await show.execute({
      items: [
        { type: 'audio', id: audio, caption: 'Escute' },
        { type: 'box', id: 'CX-001', caption: 'Cafeteira aqui' },
        { type: 'photo', id: photo },
        { type: 'photo', id: photo.replace('/m1/', '/m2/') },
      ],
    });
    expect(result.presentation).toEqual([
      { kind: 'media', ref: { kind: 'audio', path: audio, caption: 'Escute' } },
      {
        kind: 'entity',
        ref: { entity: { type: 'box', id: 'CX-001' }, name: 'Cozinha', caption: 'Cafeteira aqui' },
      },
      { kind: 'media', ref: { kind: 'photo', path: photo } },
    ]);
    expect(result.response).toMatchObject({
      result: { unavailable: [{ type: 'photo', id: photo.replace('/m1/', '/m2/') }] },
    });
    expect(readMediaReference.mock.calls).toEqual([
      [{ uid: 'u' }, audio],
      [{ uid: 'u' }, photo],
    ]);
  });

  it('rejects URL, invalid owner and type-shaped IDs before reading storage', async () => {
    const readMediaReference = vi.fn();
    const port = { readMediaReference } as unknown as Parameters<typeof createChatTools>[0];
    const show = createChatTools(port, { uid: 'u' }, 'm1').find(
      ({ declaration }) => declaration.name === 'ui_show',
    )!;
    for (const ref of [
      { type: 'photo', id: 'https://example.com' },
      { type: 'photo', id: audio },
      { type: 'item', id: '123' },
      { type: 'box', id: '123' },
    ]) {
      expect((await show.execute({ items: [ref] })).response).toHaveProperty('error');
    }
    expect(readMediaReference).not.toHaveBeenCalled();
  });

  it('keeps old explicit presentations and suppresses legacy automatic search output', () => {
    const entry: Extract<ChatEntry, { kind: 'tool' }> = {
      id: 'entry',
      kind: 'tool',
      callId: 'call',
      name: 'boxes_search',
      args: {},
      status: 'done',
      result: '{}',
      media: [{ kind: 'photo', path: photo }],
    };
    expect(presentationOf(entry)).toEqual([]);
    expect(presentationOf({ ...entry, name: 'assistant_show_image' })).toEqual([
      { kind: 'media', ref: { kind: 'photo', path: photo } },
    ]);
  });

  it('preserva o JSON completo mesmo em resultados grandes', () => {
    const result = { result: { text: 'x'.repeat(2000) } };
    expect(JSON.parse(formatToolResult(result))).toEqual(result);
    const large = { result: 'x'.repeat(70_000) };
    expect(JSON.parse(formatToolResult(large))).toEqual(large);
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
        role: 'user',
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
        role: 'user',
        parts: [
          { type: 'functionResponse', functionResponse: { name: 'x', response: { result: 1 } } },
        ],
      },
      { role: 'model', parts: [{ type: 'text', text: 'pronto' }] },
    ]);
  });
});
