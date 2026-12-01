import { useMediaQueue } from '../../media-queue/hooks/useMediaQueue';
import type { MediaPlan } from '../../media-queue/services/mediaEngines';
import type { OpenAiDeviceConfig } from '../../openai/services/openAiDeviceStorage';
import { createLocalAudioRepository } from '../services/localAudioRepository';
import { transcribeAudio } from '../services/transcribeAudio';

const processor = {
  scope: 'audio',
  createRepository: createLocalAudioRepository,
  process: transcribeAudio,
  timeoutMs: 300_000,
} as const;

export function useAudioQueue(
  uid: string | null,
  enabled: boolean,
  plan: MediaPlan,
  openAi: OpenAiDeviceConfig | null,
  language: string,
) {
  return useMediaQueue(processor, uid, enabled, plan, openAi, language);
}
