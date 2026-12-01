import type { Photo, PhotoTarget } from '../models/photo';

import type { PhotoTextField } from '../../packing/services/mediaTextFields';

export interface PhotoRepository {
  list(target: PhotoTarget): Promise<Photo[]>;
  // Envio de fotos: fila global (features/uploads), que sobrevive à troca de tela.
  describe(target: PhotoTarget, photoId: string, description: string | null): Promise<void>;
  clearText(target: PhotoTarget, photoId: string, field: PhotoTextField): Promise<void>;
  remove(target: PhotoTarget, photo: Photo): Promise<void>;
}
