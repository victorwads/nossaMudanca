import type { getStorage } from 'firebase-admin/storage';
import type { PhotoFiles } from './firestore-app-tools.js';

type Bucket = ReturnType<ReturnType<typeof getStorage>['bucket']>;

/** Arquivos das fotos no bucket padrão do projeto. */
export class StoragePhotoFiles implements PhotoFiles {
  constructor(private readonly bucket: Bucket) {}

  async save(path: string, data: Buffer, contentType: string, uploadedBy: string) {
    await this.bucket.file(path).save(data, {
      resumable: false,
      contentType,
      metadata: { metadata: { uploadedBy } },
    });
  }

  async read(path: string) {
    const [data] = await this.bucket.file(path).download();
    return data;
  }

  async remove(path: string) {
    await this.bucket.file(path).delete({ ignoreNotFound: true });
  }
}
