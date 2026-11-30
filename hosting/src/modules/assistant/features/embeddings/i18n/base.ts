import type { Translation } from '@wads.dev/i18n-ts';

export default interface EmbeddingsTranslation extends Translation {
  storageTitle: string;
  storageIndex: (count: string, megabytes: string) => string;
  storageIndexEmpty: string;
  storageModelCached: string;
  storageModelMissing: string;
  deleteModel: string;
  confirmDeleteModel: string;
  modelDeleted: string;
}
