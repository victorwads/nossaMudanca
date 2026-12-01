import { useMemo } from 'react';
import { createFirebaseMedia, type MediaAsset } from '@/shared/media/firebaseMedia';
import type { Firestore } from 'firebase/firestore';
import type { FirebaseApp } from 'firebase/app';
import { NANO_MODEL, NANO_PROVIDER, type NanoUsage } from '../../nano/services/nanoModel';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import {
  CLOUD_MEDIA_MODEL,
  CLOUD_MEDIA_PROVIDER,
  type CloudMediaUsage,
} from '../services/cloudMediaModel';
import { MediaProcessingError } from '../services/mediaFailures';

type Candidate = MediaAsset;
interface MediaProcessor<Item extends Candidate, Result extends { model: string }> {
  scope: 'photo' | 'audio';
  createRepository: (
    db: Firestore,
    moveId: string,
  ) => {
    list: (signal: AbortSignal) => Promise<{ items: Item[]; complete: boolean }>;
    save: (item: Item, result: Result, signal: AbortSignal) => Promise<void>;
  };
  process: (
    app: FirebaseApp,
    blob: Blob,
    language: string,
    allowCloud: boolean,
    signal: AbortSignal,
    onNanoUsage: (usage: NanoUsage) => void,
    onCloudUsage: (usage: CloudMediaUsage) => void,
  ) => Promise<Result>;
  timeoutMs?: number;
}

import { useBackgroundWorkQueue, type BackgroundProcessor } from './useBackgroundWorkQueue';

export function useMediaQueue<Item extends Candidate, Result extends { model: string }>(
  processor: MediaProcessor<Item, Result>,
  uid: string | null,
  enabled: boolean,
  allowCloud: boolean,
  ready: boolean,
  language: string,
) {
  const worker = useMemo<BackgroundProcessor<Item, Result>>(
    () => ({
      scope: processor.scope,
      timeoutMs: processor.timeoutMs ?? 90_000,
      createRepository: (firebase, moveId, owner) => {
        const usage = createAiUsageService(firebase.db, owner);
        const media = createFirebaseMedia(firebase.storage, firebase.db);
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
              firebase.app,
              file.slice(0, file.size, item.contentType),
              language,
              allowCloud,
              abort,
              (tokens) =>
                usage.record(
                  {
                    ...tokens,
                    provider: NANO_PROVIDER,
                    model: NANO_MODEL,
                    kind: processor.scope === 'photo' ? 'generate' : 'transcription',
                    requests: 1,
                  },
                  new Date(),
                ),
              (tokens) =>
                usage.record(
                  {
                    ...tokens,
                    provider: CLOUD_MEDIA_PROVIDER,
                    model: CLOUD_MEDIA_MODEL,
                    kind: processor.scope === 'photo' ? 'generate' : 'transcription',
                    requests: 1,
                  },
                  new Date(),
                ),
            );
          },
        };
      },
    }),
    [processor, language, allowCloud],
  );
  return useBackgroundWorkQueue(worker, uid, enabled, ready || allowCloud, true);
}
