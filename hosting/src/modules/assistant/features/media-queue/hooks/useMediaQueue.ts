import { useMemo } from 'react';
import { createFirebaseMedia, type MediaAsset } from '@/shared/media/firebaseMedia';
import type { Firestore } from 'firebase/firestore';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import type { AnthropicConfig } from '../../anthropic/services/anthropicConfig';
import type { OpenAiDeviceConfig } from '../../openai/services/openAiDeviceStorage';
import { mediaOrderKey, type MediaContext, type MediaPlan } from '../services/mediaEngines';
import { MediaProcessingError } from '../services/mediaFailures';

type Candidate = MediaAsset;
interface MediaProcessor<Item extends Candidate, Result> {
  scope: 'photo' | 'audio';
  createRepository: (
    db: Firestore,
    moveId: string,
  ) => {
    list: (signal: AbortSignal) => Promise<{ items: Item[]; complete: boolean }>;
    save: (item: Item, result: Result, signal: AbortSignal) => Promise<void>;
  };
  process: (blob: Blob, context: MediaContext, signal: AbortSignal) => Promise<Result>;
  timeoutMs?: number;
}

import { useBackgroundWorkQueue, type BackgroundProcessor } from './useBackgroundWorkQueue';

export function useMediaQueue<Item extends Candidate, Result>(
  processor: MediaProcessor<Item, Result>,
  uid: string | null,
  enabled: boolean,
  plan: MediaPlan,
  openAi: OpenAiDeviceConfig | null,
  anthropic: AnthropicConfig | null,
  language: string,
) {
  const orderKey = mediaOrderKey(plan.order);
  const { apiKey, tier, model } = openAi ?? { apiKey: '', tier: 'flex' as const };
  const { apiKey: anthropicKey, model: anthropicModel } = anthropic ?? { apiKey: '' };
  const worker = useMemo<BackgroundProcessor<Item, Result>>(
    () => ({
      scope: processor.scope,
      timeoutMs: processor.timeoutMs ?? 90_000,
      createRepository: (firebase, moveId, owner) => {
        const usage = createAiUsageService(firebase.db, owner);
        const media = createFirebaseMedia(firebase.storage, firebase.db);
        const order = orderKey ? (orderKey.split(',') as MediaContext['order']) : [];
        return {
          ...processor.createRepository(firebase.db, moveId),
          analyze: async (item, abort) => {
            let file: Blob;
            try {
              file = await media.blob(owner, item);
            } catch (error) {
              throw new MediaProcessingError('download', error);
            }
            abort.throwIfAborted();
            return processor.process(
              file.slice(0, file.size, item.contentType),
              {
                app: firebase.app,
                language,
                order,
                openAi: apiKey ? { apiKey, tier, ...(model ? { model } : {}) } : null,
                anthropic: anthropicKey
                  ? { apiKey: anthropicKey, ...(anthropicModel ? { model: anthropicModel } : {}) }
                  : null,
                onUsage: (tokens) =>
                  usage.record(
                    {
                      ...tokens,
                      kind: processor.scope === 'photo' ? 'generate' : 'transcription',
                      requests: 1,
                    },
                    new Date(),
                  ),
              },
              abort,
            );
          },
        };
      },
    }),
    [processor, language, orderKey, apiKey, tier, model, anthropicKey, anthropicModel],
  );
  return useBackgroundWorkQueue(worker, uid, enabled, plan.ready, true);
}
