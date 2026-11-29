import { createContext, useContext } from 'react';
import type { PhotoRepository } from '../services/photoRepository';

/** `null` no modo local: fotos exigem Firebase (Storage). */
export const PhotoRepositoryContext = createContext<PhotoRepository | null>(null);

export function usePhotoRepository(): PhotoRepository | null {
  return useContext(PhotoRepositoryContext);
}
