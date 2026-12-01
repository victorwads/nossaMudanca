import type AiSettingsTranslation from './base';

const pt: AiSettingsTranslation = {
  unavailable: 'Entre com sua conta para usar os recursos de IA.',
  sectionsLabel: 'Seções de IA',
  sections: { general: 'Geral', search: 'Pesquisa', images: 'Imagens', audio: 'Áudios' },
  nanoReady: {
    text: 'Pronto para o chat.',
    image: 'Pronto para analisar imagens.',
    audio: 'Pronto para transcrever áudios.',
  },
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
    photosTitle: 'Fila de fotos',
    photosHint:
      'Com esta página aberta, o app descreve fotos e lê o texto das imagens. Por padrão, a análise é feita só no aparelho.',
    photosProgress: (done, total) => `${done} de ${total} fotos processadas`,
    photosNoMove: 'Abra uma mudança compartilhada para processar fotos.',
    photosOff: 'Ligue os Serviços de IA para processar fotos.',
    photosLocalWaiting:
      'Aguardando o Gemini Nano para imagens. Nenhuma foto será enviada para análise na nuvem.',
    photosProcessing: 'Descrevendo fotos e lendo o texto…',
    photosDone: 'Não há mais fotos pendentes.',
    photosScanError: 'Não foi possível buscar as fotos. Verifique a conexão e tente agora.',
    photosCloudLabel: 'Permitir análise de fotos na nuvem',
    photosCloudDescription:
      'Quando esta opção está ligada, o app envia a imagem ao Google Vertex AI se o Gemini Nano não conseguir analisá-la.',
    photosLocalOnly: 'Indisponível com o provedor Gemini Nano: ele só analisa fotos no aparelho.',
    photosFailureDetails: 'Ver fotos com falha',
    photosConfirmTitle: 'Permitir o envio de fotos?',
    photosConfirmDescription:
      'Se o Gemini Nano não conseguir analisar uma foto, o app enviará a imagem ao Google Vertex AI para descrevê-la e ler o texto visível. Isso inclui fotos pendentes e futuras de caixas e itens.',
    photosConfirmScope:
      'A permissão vale para sua conta em todos os aparelhos. Desative-a aqui a qualquer momento para impedir novos envios.',
    photosCancel: 'Cancelar',
    photosConfirmAllow: 'Permitir envio',
    photosFailed: (count) =>
      count === 1 ? '1 foto não foi processada' : `${count} fotos não foram processadas`,
    photosFailureLine: (count, reason) => `${count} · ${reason}`,
    photosExhausted: (count) =>
      count === 1
        ? '1 foto atingiu o limite de tentativas automáticas.'
        : `${count} fotos atingiram o limite de tentativas automáticas.`,
    photosFailurePhoto: (boxCode, photoRef) => `Caixa ${boxCode} · Foto ${photoRef}`,
    photosFailureReasons: {
      download: 'Não foi possível baixar a foto do armazenamento.',
      decode: 'A imagem está danificada ou usa um formato não compatível.',
      nanoUnavailable: 'O Gemini Nano não está pronto para imagens.',
      nano: 'Não foi possível analisar com o Gemini Nano.',
      cloud: 'O Google Vertex AI não conseguiu analisar a foto.',
      appCheck: 'Não foi possível verificar o acesso ao Google Vertex AI (App Check).',
      quota: 'O Google Vertex AI atingiu o limite de uso.',
      invalidResponse: 'A IA não retornou uma descrição e um texto válidos.',
      save: 'Não foi possível salvar o resultado.',
      timeout: 'O processamento demorou demais.',
    },
    photosAutoRetry: 'Mantenha a página aberta para repetir as tentativas restantes.',
    photosRetryNow: 'Tentar agora',
  },
  audio: {
    title: 'Fila de transcrição',
    hint: 'Mantenha esta página aberta para transcrever os áudios das caixas. Por padrão, a transcrição roda só no aparelho.',
    noMove: 'Abra uma mudança compartilhada para transcrever áudios.',
    off: 'Ligue os Serviços de IA para transcrever áudios.',
    localWaiting:
      'Aguardando o Gemini Nano para áudio. Nenhuma gravação será enviada para transcrição na nuvem.',
    processing: 'Transcrevendo áudios…',
    done: 'Não há mais áudios pendentes.',
    scanError: 'Não foi possível buscar os áudios. Verifique a conexão e tente agora.',
    cloudLabel: 'Permitir transcrição de áudios na nuvem',
    cloudDescription:
      'Se o Gemini Nano não conseguir transcrever, o app envia o trecho de áudio ao Google Vertex AI.',
    localOnly: 'Indisponível com o provedor Gemini Nano: ele só transcreve no aparelho.',
    failureDetails: 'Ver áudios com falha',
    confirmTitle: 'Permitir o envio de áudios?',
    confirmDescription:
      'Se o Gemini Nano não conseguir transcrever, o app enviará trechos de gravações pendentes e futuras ao Google Vertex AI para transcrição.',
    progress: (done, total) => `${done} de ${total} áudios transcritos`,
    failed: (count) =>
      count === 1 ? '1 áudio não foi transcrito' : `${count} áudios não foram transcritos`,
    exhausted: (count) =>
      count === 1
        ? '1 áudio atingiu o limite de tentativas automáticas.'
        : `${count} áudios atingiram o limite de tentativas automáticas.`,
    failureItem: (box, id) => `Caixa ${box} · Áudio ${id}`,
    failureReasons: {
      download: 'Não foi possível baixar o áudio do armazenamento.',
      decode: 'O áudio está danificado ou usa um formato não compatível.',
      nanoUnavailable: 'O Gemini Nano não está pronto para áudio.',
      nano: 'Não foi possível transcrever com o Gemini Nano.',
      cloud: 'O Google Vertex AI não conseguiu transcrever o trecho.',
      invalidResponse: 'A IA não retornou uma transcrição válida.',
    },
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
