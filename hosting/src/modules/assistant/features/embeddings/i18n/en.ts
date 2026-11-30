import type EmbeddingsTranslation from './base';

const en: EmbeddingsTranslation = {
  storageTitle: 'Smart search',
  storageIndex: (count, megabytes) => `Move index: ${count} vectors (≈ ${megabytes} MB cached)`,
  storageIndexEmpty: 'Move index: empty.',
  storageModelCached: 'AI model downloaded on this device.',
  storageModelMissing: 'AI model not downloaded on this device.',
  deleteModel: 'Delete AI model from this device',
  confirmDeleteModel:
    'Delete the smart search model from this device? Search by meaning stops here until it is downloaded again.',
  modelDeleted: 'Model deleted.',
};

export default en;
