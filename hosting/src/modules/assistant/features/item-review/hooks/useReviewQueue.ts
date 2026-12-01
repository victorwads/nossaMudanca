import { useMemo } from 'react';
import {
  useBackgroundWorkQueue,
  type BackgroundProcessor,
} from '../../media-queue/hooks/useBackgroundWorkQueue';
import { useNanoStatus } from '../../nano/hooks/useNanoStatus';
import { useOpenAiDevice } from '../../openai/hooks/useOpenAiDevice';
import { useAiSettings } from '../../settings/context/aiSettingsContext';
import { createAiUsageService } from '../../usage/services/aiUsageService';
import { reviewBox, reviewProviderOrder } from '../services/reviewModel';
import { createReviewRepository } from '../services/reviewRepository';
import type { ReviewPlan } from '../services/reviewPlan';

type Candidate = Awaited<
  ReturnType<ReturnType<typeof createReviewRepository>['list']>
>['items'][number];

export function useReviewQueue(locale: string) {
  const { uid, settings } = useAiSettings();
  const openAi = useOpenAiDevice(uid);
  const enabled = settings.enabled && settings.itemReviewEnabled;
  const local = useNanoStatus('text', enabled, false);
  const { textProvider, itemReviewCloud, itemReviewProvider } = settings;
  const selected = itemReviewProvider === 'chat' ? textProvider : itemReviewProvider;
  const hasOpenAiKey = Boolean(openAi.apiKey);
  const ready = local?.state === 'available';
  const providers = useMemo(
    () => reviewProviderOrder(selected, ready, itemReviewCloud, hasOpenAiKey),
    [selected, ready, itemReviewCloud, hasOpenAiKey],
  );
  const worker = useMemo<BackgroundProcessor<Candidate, ReviewPlan>>(
    () => ({
      scope: 'review',
      timeoutMs: 180_000,
      createRepository: (firebase, moveId, owner) => {
        const usage = createAiUsageService(firebase.db, owner);
        return {
          ...createReviewRepository(firebase.db, moveId, owner),
          analyze: (item, signal) =>
            reviewBox(
              firebase.app,
              item.box,
              providers,
              locale,
              signal,
              (provider, model, tokens) =>
                usage.record(
                  { ...tokens, provider, model, kind: 'generate', requests: 1 },
                  new Date(),
                ),
              { config: openAi, scope: JSON.stringify([owner, moveId, 'item-review']) },
            ),
        };
      },
    }),
    [providers, locale, openAi],
  );
  const queue = useBackgroundWorkQueue(worker, uid, enabled, providers.length > 0);
  return { queue, enabled, ready: providers.length > 0, selected, hasOpenAiKey };
}
