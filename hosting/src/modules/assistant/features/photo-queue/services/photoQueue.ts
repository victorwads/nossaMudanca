import type { PhotoAnalysis, PhotoCandidate } from './localPhotoRepository';

export interface PhotoQueueProgress {
  phase: 'scanning' | 'processing' | 'done' | 'error';
  total: number;
  processed: number;
}

export async function runPhotoQueue({
  list,
  analyze,
  save,
  ready,
  signal,
  report,
}: {
  list: (signal: AbortSignal) => Promise<PhotoCandidate[]>;
  analyze: (photo: PhotoCandidate, signal: AbortSignal) => Promise<PhotoAnalysis>;
  save: (photo: PhotoCandidate, result: PhotoAnalysis, signal: AbortSignal) => Promise<void>;
  ready: () => Promise<boolean>;
  signal: AbortSignal;
  report: (progress: PhotoQueueProgress) => void;
}) {
  let total = 0;
  let processed = 0;
  let failed = false;
  try {
    signal.throwIfAborted();
    report({ phase: 'scanning', total, processed });
    const photos = await list(signal);
    signal.throwIfAborted();
    total = photos.length;
    for (const photo of photos) {
      if (!(await ready())) throw new Error('Gemini Nano is not ready');
      signal.throwIfAborted();
      report({ phase: 'processing', total, processed });
      try {
        const result = await analyze(photo, signal);
        signal.throwIfAborted();
        await save(photo, result, signal);
        processed += 1;
      } catch {
        if (signal.aborted) return;
        failed = true;
      }
    }
  } catch {
    failed = true;
  }
  if (!signal.aborted) report({ phase: failed ? 'error' : 'done', total, processed });
}
