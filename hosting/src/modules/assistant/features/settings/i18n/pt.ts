import type AiSettingsTranslation from './base';

const pt: AiSettingsTranslation = {
  unavailable: 'Entre com sua conta para usar os recursos de IA.',
  enabledLabel: 'Serviços de IA',
  enabledDescription: 'Liga os recursos de inteligência artificial do app para a sua conta.',
  embeddingsLabel: 'Busca inteligente no aparelho',
  embeddingsDescription: (megabytes) =>
    `Encontra caixas pelo significado (ex.: "coisas de cozinha"), mesmo offline. Usa um modelo aberto (EmbeddingGemma, ~${megabytes} MB) baixado uma vez neste aparelho.`,
  confirmDownload: (megabytes) =>
    `Baixar o modelo de busca inteligente (~${megabytes} MB) neste aparelho? O download acontece uma vez só; prefira Wi-Fi.`,
  downloadNeeded: (megabytes) =>
    `A busca inteligente está ligada na sua conta, mas o modelo (~${megabytes} MB) ainda não foi baixado neste aparelho.`,
  downloadModel: (megabytes) => `Baixar modelo (~${megabytes} MB)`,
  modelIdle: 'O modelo abre quando houver algo para indexar ou buscar.',
  modelOpening: 'Abrindo o modelo…',
  modelDownloading: (percent, loaded, total) =>
    `Baixando o modelo: ${percent}% (${loaded} de ${total} MB)`,
  modelReady: (device) => `Modelo pronto (${device}).`,
  modelError: 'Não foi possível abrir o modelo. Tentaremos de novo mais tarde.',
  deviceWebGpu: 'WebGPU',
  deviceWasm: 'WASM',
  providerLabel: 'Provedor preferido',
  providerHint:
    'No modo Automático, o chat começa com Gemini (Firebase AI Logic). Em caso de cota ou indisponibilidade, o fallback previsto é Gemini → OpenAI → Anthropic no servidor, conforme as chaves configuradas. Nesta versão o chat usa apenas Firebase AI Logic.',
  providerAuto: 'Automático',
  providerOpenAi: 'OpenAI',
  providerAnthropic: 'Anthropic',
  providerGoogle: 'Google',
  providerLocal: 'Neste aparelho',
  providerGoogleAiLogic: 'Gemini (Firebase AI Logic)',
  queueTitle: 'Indexação para a busca',
  queueProgress: (indexed, total) => `${indexed} de ${total} itens indexados`,
  statusOff: 'Ligue a busca inteligente para indexar as caixas.',
  statusScanning: 'Procurando o que mudou…',
  statusIndexing: (current) => `Indexando ${current}…`,
  statusPaused: 'Pausada neste aparelho.',
  statusError: 'A indexação falhou; tentaremos de novo em alguns minutos.',
  statusDone: 'Tudo indexado.',
  statusWaiting: 'Aguardando o aparelho ficar livre.',
  pause: 'Pausar',
  resume: 'Retomar',
  reindex: 'Reindexar tudo',
  confirmReindex:
    'Gerar de novo os vetores de todas as caixas, itens, fotos e áudios? Pode levar alguns minutos.',
  usageTitle: (month) => `Consumo de ${month}`,
  usageLoading: 'Carregando…',
  usageEmpty: 'Nenhum uso de IA neste mês.',
  usageLine: (provider, model, requests, tokens) =>
    `${provider} · ${model}: ${requests} requisições · ${tokens} tokens`,
  usageError: 'Não foi possível carregar o consumo.',
};

export default pt;
