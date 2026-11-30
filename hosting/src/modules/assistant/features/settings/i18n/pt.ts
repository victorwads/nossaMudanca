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
    'Automático tenta o Nano para respostas sem ferramentas, depois Vertex AI e AI Studio. A opção Gemini Nano não envia o chat para a nuvem. OpenAI e Anthropic ainda não estão disponíveis.',
  providerAuto: 'Automático',
  providerOpenAi: 'OpenAI (servidor, em breve)',
  providerAnthropic: 'Anthropic (servidor, em breve)',
  providerAiStudio: 'Google · AI Studio (Gemini Developer API)',
  providerVertex: 'Google · Vertex AI',
  providerNano: 'Gemini Nano (no aparelho)',
  nano: {
    notice: 'Use o Chrome no computador para processar imagens e usar o Gemini Nano no aparelho.',
    checking: 'Verificando o Gemini Nano…',
    ready: 'Disponível para chat e fotos.',
    chatOnly: 'Disponível para chat. Imagens indisponíveis neste Chrome.',
    imageOnly: 'Disponível para fotos. Chat indisponível neste Chrome.',
    download: 'Baixar Gemini Nano',
    downloadable: 'Ainda não baixado. O Chrome precisa baixar o modelo uma vez.',
    downloading: 'Baixando o Gemini Nano…',
    downloadPercent: (percent) => `Baixando o Gemini Nano: ${percent}%`,
    downloadError:
      'Não foi possível baixar. Confira o espaço livre e use uma rede sem limite de dados.',
    unavailable: {
      desktop: 'Indisponível: só no Chrome para computador.',
      secure: 'Indisponível: abra o app em uma conexão segura (HTTPS).',
      browser:
        'Indisponível: a Prompt API não está ativa neste Chrome. Atualize o navegador e confira as flags.',
      model:
        'Indisponível: o Chrome não liberou o modelo. Confira os requisitos de hardware, espaço, as flags e as políticas do navegador.',
    },
    photosTitle: 'Processamento de fotos no aparelho',
    photosHint:
      'Nesta aba, o Nano descreve as fotos pendentes e lê o texto das imagens. Só os resultados são salvos na mudança.',
    photosProgress: (done, total) => `${done} de ${total} fotos processadas`,
    photosNoMove: 'Abra uma mudança compartilhada para processar fotos.',
    photosWaiting: 'Aguardando os Serviços de IA e o Nano com suporte a imagens.',
    photosProcessing: 'Descrevendo fotos e extraindo texto…',
    photosDone: 'Não há mais fotos pendentes nesta fila.',
    photosError: 'Algumas fotos não puderam ser processadas. Tentaremos de novo em alguns minutos.',
  },
  providerLocal: 'Neste aparelho',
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
