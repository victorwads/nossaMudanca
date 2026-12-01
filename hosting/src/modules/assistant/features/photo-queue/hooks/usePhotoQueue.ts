import { useMediaQueue } from '../../media-queue/hooks/useMediaQueue';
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
  allowCloud: boolean,
  ready: boolean,
  language: string,
) {
  return useMediaQueue(processor, uid, enabled, allowCloud, ready, language);
}
