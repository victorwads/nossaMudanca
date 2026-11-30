import type EmbeddingsTranslation from './base';

const pt: EmbeddingsTranslation = {
  storageTitle: 'Busca inteligente',
  storageIndex: (count, megabytes) =>
    `Índice da mudança: ${count} vetores (≈ ${megabytes} MB em cache)`,
  storageIndexEmpty: 'Índice da mudança: vazio.',
  storageModelCached: 'Modelo de IA baixado neste aparelho.',
  storageModelMissing: 'Modelo de IA não baixado neste aparelho.',
  deleteModel: 'Apagar modelo de IA deste aparelho',
  confirmDeleteModel:
    'Apagar o modelo de busca inteligente deste aparelho? A busca por significado para aqui até baixar de novo.',
  modelDeleted: 'Modelo apagado.',
};

export default pt;
