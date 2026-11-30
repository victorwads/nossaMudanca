import { describe, expect, it, vi } from 'vitest';
import { nanoPhotoPatch } from './localPhotoRepository';
import { runPhotoQueue } from './photoQueue';

const photo = {
  path: 'box/photos/photo',
  boxPath: 'box',
  ownerPath: 'box',
  storagePath: 'photo',
  contentType: 'image/png',
};
const analysis = { description: 'Cabo em caixa', extractedText: '' };
const now = '2026-11-30T12:00:00.000Z';

describe('local photo queue', () => {
  it('preserves existing descriptions and persists an empty OCR as processed', () => {
    expect(nanoPhotoPatch({ description: 'Manual' }, analysis, now)).toEqual({
      extractedText: '',
      extractedBy: 'ai',
      extractedAt: now,
      model: 'gemini-nano',
    });
    expect(nanoPhotoPatch({ description: '', extractedText: '' }, analysis, now)).toBeNull();
    expect(nanoPhotoPatch({ deletedAt: now }, analysis, now)).toBeNull();
  });
  it('processes pending photos independently and reports failed ones without counting them', async () => {
    const list = () => Promise.resolve([photo, { ...photo, path: 'second' }]);
    const analyze = vi
      .fn()
      .mockRejectedValueOnce(new Error('bad image'))
      .mockResolvedValueOnce(analysis);
    const save = vi.fn();
    const report = vi.fn();
    await runPhotoQueue({
      list,
      analyze,
      save,
      ready: () => Promise.resolve(true),
      signal: new AbortController().signal,
      report,
    });
    expect(save).toHaveBeenCalledOnce();
    expect(report).toHaveBeenLastCalledWith({ phase: 'error', total: 2, processed: 1 });
  });
  it('does not write an analysis if paused mid-inference', async () => {
    const controller = new AbortController();
    const save = vi.fn();
    await runPhotoQueue({
      list: () => Promise.resolve([photo]),
      analyze: () => {
        controller.abort();
        return Promise.resolve(analysis);
      },
      save,
      ready: () => Promise.resolve(true),
      signal: controller.signal,
      report: vi.fn(),
    });
    expect(save).not.toHaveBeenCalled();
  });
});
