import { useMediaQueue } from '../../media-queue/hooks/useMediaQueue';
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
  allowCloud: boolean,
  ready: boolean,
  language: string,
) {
  return useMediaQueue(processor, uid, enabled, allowCloud, ready, language);
}
