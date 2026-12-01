import type EmbeddingsTranslation from './base';

const en: EmbeddingsTranslation = {
  storageTitle: 'Smart search',
  storageIndex: (count, megabytes) => `Move index: ${count} vectors (≈ ${megabytes} MB cached)`,
  storageIndexEmpty: 'Move index: empty.',
  storageModelCached: 'AI model downloaded on this device.',
  storageModelMissing: 'AI model not downloaded on this device.',
  deleteModel: 'Delete AI model from this device',
  confirmDeleteModel:
    'Delete the model and pause indexing on this device? The app downloads it again when you resume the queue or use smart search.',
  modelDeleted: 'Model deleted.',
};

export default en;
