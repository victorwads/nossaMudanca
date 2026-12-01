import { useMediaQueue } from '../../media-queue/hooks/useMediaQueue';
import type { MediaPlan } from '../../media-queue/services/mediaEngines';
import type { OpenAiDeviceConfig } from '../../openai/services/openAiDeviceStorage';
import { analyzePhoto } from '../services/analyzePhoto';
import { createLocalPhotoRepository } from '../services/localPhotoRepository';

const processor = {
  scope: 'photo',
  createRepository: createLocalPhotoRepository,
  process: analyzePhoto,
} as const;

export function usePhotoQueue(
  uid: string | null,
  enabled: boolean,
  plan: MediaPlan,
  openAi: OpenAiDeviceConfig | null,
  language: string,
) {
  return useMediaQueue(processor, uid, enabled, plan, openAi, language);
}
