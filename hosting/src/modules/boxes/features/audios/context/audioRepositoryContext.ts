import { createContext, useContext } from 'react';
import type { AudioRepository } from '../services/audioRepository';

/** `null` no modo local: áudios exigem Firebase (Storage). */
export const AudioRepositoryContext = createContext<AudioRepository | null>(null);

export function useAudioRepository(): AudioRepository | null {
  return useContext(AudioRepositoryContext);
}
