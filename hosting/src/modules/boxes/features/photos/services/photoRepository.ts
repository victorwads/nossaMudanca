import type { Photo, PhotoTarget } from '../models/photo';

export interface PhotoRepository {
  list(target: PhotoTarget): Promise<Photo[]>;
  /** Comprime, envia ao Storage e cria o documento (descrição pendente). */
  add(target: PhotoTarget, file: Blob): Promise<Photo>;
  describe(target: PhotoTarget, photoId: string, description: string | null): Promise<void>;
  remove(target: PhotoTarget, photo: Photo): Promise<void>;
}
