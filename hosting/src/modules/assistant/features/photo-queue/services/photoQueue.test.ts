import { describe, expect, it, vi } from 'vitest';
import { photoAnalysisPatch } from './localPhotoRepository';
import { MediaProcessingError, type MediaFailures } from '../../media-queue/services/mediaFailures';
import { runMediaQueue } from '../../media-queue/services/mediaQueue';

const photo = (path: string) => ({
  path,
  boxPath: 'box',
  ownerPath: 'box',
  storagePath: path,
  contentType: 'image/png',
});
const analysis = { description: 'Cabo em caixa', extractedText: '', model: 'gemini-nano' };
const timestamp = '2026-11-30T12:00:00.000Z';

function setup() {
  return {
    list: () =>
      Promise.resolve({ items: [photo('first'), photo('middle'), photo('last')], complete: true }),
    analyze: vi.fn(() => Promise.resolve(analysis)),
    save: vi.fn(() => Promise.resolve()),
    report: vi.fn(),
    persist: vi.fn(),
    failures: new Map() as MediaFailures,
    signal: new AbortController().signal,
  };
}

describe('photo queue', () => {
  it('preserves manual fields and persists an empty OCR and the actual model', () => {
    const cloud = { ...analysis, model: 'gemini-3.8-flash' };
    expect(photoAnalysisPatch({ description: 'Manual' }, cloud, timestamp)).toEqual({
      extractedText: '',
      extractedBy: 'ai',
      extractedAt: timestamp,
      extractedSource: { via: 'cloud', model: cloud.model, at: timestamp },
      model: cloud.model,
    });
    expect(
      photoAnalysisPatch({ description: '', extractedText: '' }, analysis, timestamp),
    ).toBeNull();
    expect(photoAnalysisPatch({ deletedAt: timestamp }, analysis, timestamp)).toBeNull();
  });

  it('saves the last photo even when the one in the middle fails', async () => {
    const input = setup();
    input.analyze
      .mockResolvedValueOnce(analysis)
      .mockRejectedValueOnce(
        new MediaProcessingError(
          'decode',
          new DOMException('Image could not be decoded', 'InvalidStateError'),
        ),
      );
    await runMediaQueue({ ...input, now: () => 0 });
    expect(input.save.mock.calls.map((args: unknown[]) => args[0])).toEqual([
      photo('first'),
      photo('last'),
    ]);
    expect(input.failures.get('middle')).toEqual({
      reason: 'decode',
      detail: 'InvalidStateError: Image could not be decoded',
      attempts: 1,
      retryAt: 60_000,
    });
    expect(input.persist).toHaveBeenCalledOnce();
    expect(input.report).toHaveBeenLastCalledWith({
      phase: 'done',
      total: 3,
      processed: 2,
      failed: 1,
      exhausted: 0,
      reasons: { decode: 1 },
      failureItems: [
        {
          path: 'middle',
          reason: 'decode',
          detail: 'InvalidStateError: Image could not be decoded',
        },
      ],
      retryAt: 60_000,
    });
  });

  it('keeps going when saving a photo fails', async () => {
    const input = setup();
    input.save.mockRejectedValueOnce(new Error('offline'));
    await runMediaQueue(input);
    expect(input.save).toHaveBeenCalledTimes(3);
    expect(input.failures.get('first')?.reason).toBe('save');
  });

  it('skips backoff, resumes only due photos and stops after four attempts', async () => {
    const input = setup();
    input.analyze.mockRejectedValue(new MediaProcessingError('nanoUnavailable'));
    const list = () => Promise.resolve({ items: [photo('middle')], complete: true });
    const pass = (time: number) => runMediaQueue({ ...input, list, now: () => time });
    await pass(0);
    await pass(59_999);
    expect(input.analyze).toHaveBeenCalledOnce();
    await pass(60_000);
    await pass(180_000);
    await pass(420_000);
    await pass(1_000_000);
    expect(input.analyze).toHaveBeenCalledTimes(4);
    expect(input.failures.get('middle')).toEqual({
      reason: 'nanoUnavailable',
      attempts: 4,
      retryAt: null,
    });
    input.analyze.mockResolvedValue(analysis);
    await runMediaQueue({ ...input, list, retryNow: true });
    expect(input.save).toHaveBeenCalledOnce();
    expect(input.failures.size).toBe(0);
  });

  it('requeues a previously exhausted photo after a field is cleared', async () => {
    const input = setup();
    input.failures.set('middle', { reason: 'download', attempts: 4, retryAt: null });
    const item = { ...photo('middle'), reprocessId: 'new-pass' };
    await runMediaQueue({
      ...input,
      list: () => Promise.resolve({ items: [item], complete: true }),
    });
    expect(input.analyze).toHaveBeenCalledOnce();
    expect(input.failures.size).toBe(0);
    expect(input.save).toHaveBeenCalledOnce();
  });

  it('times out a stuck photo and moves on', async () => {
    vi.useFakeTimers();
    try {
      const input = setup();
      input.analyze.mockImplementationOnce(() => new Promise(() => undefined));
      const pass = runMediaQueue({ ...input, timeoutMs: 50 });
      await vi.advanceTimersByTimeAsync(50);
      await pass;
      expect(input.save).toHaveBeenCalledTimes(2);
      expect(input.failures.get('first')?.reason).toBe('timeout');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not write or consume a retry if paused mid-inference', async () => {
    const input = setup();
    const controller = new AbortController();
    input.analyze.mockImplementationOnce(() => {
      controller.abort();
      return Promise.resolve(analysis);
    });
    await runMediaQueue({ ...input, signal: controller.signal });
    expect(input.save).not.toHaveBeenCalled();
    expect(input.persist).not.toHaveBeenCalled();
  });
});

it('reports pending media without downloading while paused or waiting for Nano', async () => {
  const input = setup();
  await runMediaQueue({ ...input, execute: false });
  expect(input.report).toHaveBeenLastCalledWith(
    expect.objectContaining({ phase: 'idle', total: 3, processed: 0 }),
  );
  expect(input.analyze).not.toHaveBeenCalled();
  expect(input.save).not.toHaveBeenCalled();
});

it('keeps retries absent in a partial replica without scheduling a retry loop', async () => {
  const input = setup();
  input.failures.set('missing', { reason: 'download', attempts: 1, retryAt: 1 });
  await expect(
    runMediaQueue({ ...input, list: () => Promise.resolve({ items: [], complete: false }) }),
  ).resolves.toBeNull();
  expect(input.failures.has('missing')).toBe(true);
  expect(input.persist).not.toHaveBeenCalled();
});
