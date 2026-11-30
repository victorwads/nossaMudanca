import { describe, expect, it, vi } from 'vitest';
import { buildMoveSummary, toAudio, toBox, toItem, toPhoto, type ScannedBox } from './documents.js';
import { searchBoxes } from './boxesSearch.js';
import { EMBEDDING_MODEL } from './embeddingModel.js';

const moveId = 'move-1';
const base = `moves/${moveId}/boxes/CX-001`;
const itemPath = `${base}/items/i`;
const photoPath = `${itemPath}/photos/p`;
const audioPath = `${base}/audios/a`;
const scan: ScannedBox[] = [{
  box: toBox({ code: 'CX-001', name: 'Escritório', fragile: true }), closed: true,
  items: [{ item: toItem('i', { name: 'Adaptador', quantity: 2 }), photos: [
    toPhoto(photoPath, 'p', { description: 'Conector preto', extractedText: 'Vídeo HDMI' }),
  ] }],
  photos: [toPhoto(`${base}/photos/blank`, 'blank', { extractedText: '' })],
  audios: [toAudio(audioPath, 'a', { transcript: 'O carregador fica aqui' }), toAudio(`${base}/audios/pending`, 'pending')],
}, {
  box: toBox({ code: 'CR-002' }), closed: false, items: [], photos: [], audios: [],
}, {
  box: toBox({ code: 'CI-003', transport: 'car', aiReview: { status: 'pending' } }), closed: false, items: [], photos: [], audios: [],
}];
const vector = Array.from({ length: EMBEDDING_MODEL.dims }, (_, i) => Number(i === 0));
const entry = (path: string, entity: string, text: string) => ({ path, entity, text, vector, chunk: 0, model: EMBEDDING_MODEL.id, dims: EMBEDDING_MODEL.dims });
const itemEntry = entry(itemPath, 'item', '2 × Adaptador');
const photoEntry = entry(photoPath, 'photo', 'Conector preto Vídeo HDMI');

describe('boxes_search', () => {
  it('rankeia por cosseno sem exigir coincidência literal e aplica o limite', async () => {
    const embed = vi.fn(async () => vector);
    const result = await searchBoxes({ moveId, query: 'periférico para monitor', limit: 1 }, scan, async () => [itemEntry, photoEntry], embed);
    expect(embed).toHaveBeenCalledWith('periférico para monitor');
    expect(result).toEqual({ mode: 'vector', hits: [{ boxCode: 'CX-001', boxName: 'Escritório', itemId: 'i', itemName: 'Adaptador', path: itemPath, score: 1, snippet: '2 × Adaptador', source: 'item' }] });
  });
  it('identifica OCR num vetor legado da foto e ignora vetores órfãos/incompatíveis/antigos', async () => {
    const result = await searchBoxes({ moveId, query: 'video hdmi' }, scan, async () => [
      photoEntry, { ...photoEntry, path: `${base}/photos/deleted` }, { ...itemEntry, model: 'another-model' },
      { ...itemEntry, text: 'versão antiga' }, { ...itemEntry, dims: 768 }, { ...itemEntry, vector: [1] },
    ], async () => vector);
    expect(result).toMatchObject({ mode: 'vector', hits: [{ source: 'photo_text', snippet: 'Vídeo HDMI', itemName: 'Adaptador' }] });
    expect(result.hits).toHaveLength(1);
  });
  it('não troca o modo quando há vetores válidos mas nenhum hit relevante', async () => {
    expect(await searchBoxes({ moveId, query: 'Adaptador' }, scan, async () => [itemEntry], async () => [...vector].reverse())).toEqual({ mode: 'vector', hits: [] });
  });
  it('mostra fallback textual normalizado e distingue os motivos', async () => {
    const input = { moveId, query: 'Onde esta o vídeo HDMI?' };
    const embed = vi.fn(async () => vector);
    expect(await searchBoxes(input, scan, async () => [], embed)).toMatchObject({ mode: 'text', fallbackReason: 'no_index', hits: [{ source: 'photo_text', score: 1 }] });
    expect(embed).not.toHaveBeenCalled();
    expect(await searchBoxes(input, scan, async () => { throw Error(); }, embed)).toMatchObject({ fallbackReason: 'index_unavailable' });
    expect(await searchBoxes(input, scan, async () => [photoEntry], async () => null)).toMatchObject({ fallbackReason: 'embedding_unavailable' });
    expect(await searchBoxes(input, scan, async () => [photoEntry], async () => { throw Error(); })).toMatchObject({ fallbackReason: 'embedding_error' });
    expect(await searchBoxes({ moveId, query: 'conector' }, scan, async () => [], embed)).toMatchObject({ hits: [{ source: 'photo_description', snippet: 'Conector preto' }] });
    expect(await searchBoxes({ moveId, query: 'carregador' }, scan, async () => [], embed)).toMatchObject({ hits: [{ source: 'audio_transcript', path: audioPath }] });
  });
});

it('move_get inclui datas/metadados e somente agregados; OCR vazio não é pendência', () => {
  const createdAt = '2026-03-01T10:00:00.000Z';
  const summary = buildMoveSummary(moveId, { name: 'Mudança', notes: 'Elevador reservado', origin: { address: 'Rua A', scheduledAt: '2026-03-02T10:00' }, destination: { address: 'Rua B', scheduledAt: '2026-03-02T15:00' }, members: ['uid'], memberProfiles: { uid: { name: 'Victor' } }, createdBy: 'uid', createdAt: { toDate: () => new Date(createdAt) }, updatedAt: createdAt }, scan, true, false);
  expect(summary).toEqual({
    move: { id: moveId, name: 'Mudança', notes: 'Elevador reservado', origin: { address: 'Rua A', scheduledAt: '2026-03-02T10:00' }, destination: { address: 'Rua B', scheduledAt: '2026-03-02T15:00' }, members: ['uid'], memberProfiles: { uid: { name: 'Victor' } }, createdBy: 'uid', createdAt, updatedAt: createdAt },
    totals: { boxes: 3, boxesByPrefix: { CX: 1, CR: 1, CI: 1 }, boxesByTransport: { truck: 1, car: 2 }, openBoxes: 2, closedBoxes: 1, fragileBoxes: 1, items: 1, photos: 2, audios: 2, pending: { photo_description: 1, photo_text: 0, audio_transcript: 1 }, boxesNeedingReview: 2 },
    apartment: { exists: true }, truck: { exists: false },
  });
});
