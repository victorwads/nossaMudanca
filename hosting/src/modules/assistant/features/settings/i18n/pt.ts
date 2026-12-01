import type AiSettingsTranslation from './base';

const pt: AiSettingsTranslation = {
  unavailable: 'Entre com sua conta para usar os recursos de IA.',
  sectionsLabel: 'Seções de IA',
  headerProgress: (done, total) => `${done} de ${total}`,
  headerQueues: { search: 'Indexação', images: 'Fotos', audio: 'Áudios', reviews: 'Revisões' },
  sections: {
    general: 'Geral',
    search: 'Pesquisa',
    images: 'Imagens',
    audio: 'Áudios',
    reviews: 'Revisões',
  },
  servicesOff: 'Os serviços de IA estão desligados para sua conta.',
  openGeneral: 'Abrir Geral',
  cloudTitle: 'Permissão para Google AI',
  indexNeedsDownload: 'A indexação começa depois que o modelo for baixado.',
  review: {
    title: 'Fila de revisão de itens',
    hint: 'A IA pode adicionar e corrigir itens da caixa. Não exclui itens nem altera fotos ou áudios.',
    enabled: 'Revisar itens automaticamente',
    off: 'A revisão automática está desligada.',
    noMove: 'Abra uma mudança compartilhada para revisar itens.',
    modelBlocked:
      'Nenhum modelo autorizado está disponível. Confira o Gemini Nano e o provedor em Geral.',
    processing: 'Revisando os itens…',
    done: 'Nenhuma caixa pronta agora. As caixas com mídia pendente aguardam as filas de Imagens e Áudios.',
    scanError: 'Não foi possível verificar as caixas. Confira a conexão e tente novamente.',
    failureDetails: 'Ver caixas com falha',
    invalidResponse: 'O modelo não retornou uma lista de alterações válida.',
    cloudError: 'O Google AI não conseguiu revisar a caixa.',
    nanoError: 'O Gemini Nano não conseguiu revisar a caixa.',
    cloudLabel: 'Permitir envio de texto para revisão',
    cloudDescription:
      'Desligado por padrão. Autoriza enviar apenas texto ao provedor escolhido, sem anexar fotos ou áudios.',
    cloudLocalOnly: 'O provedor Gemini Nano não envia dados à nuvem.',
    confirmTitle: 'Enviar texto a um provedor na nuvem?',
    confirmDescription:
      'O provedor escolhido pode receber dados de itens, descrições e textos lidos de fotos e transcrições. Se seguir o chat no modo Automático, o texto pode ir à OpenAI (com chave neste navegador) ou ao Google AI. O uso da OpenAI é cobrado no seu projeto. Nenhum arquivo de foto ou áudio é enviado.',
    progress: (done, total) => `${done} de ${total} caixas revisadas`,
    failed: (count) => (count === 1 ? '1 caixa com falha' : `${count} caixas com falha`),
    exhausted: (count) =>
      count === 1
        ? '1 caixa atingiu o limite de tentativas.'
        : `${count} caixas atingiram o limite de tentativas.`,
    failureItem: (code) => `Caixa ${code}`,
    activationHint:
      'Uma caixa só entra na fila quando todas as descrições de fotos, leituras de texto e transcrições estiverem prontas.',
    modelTitle: 'Provedor do Assistente',
    modelHint:
      'Escolha o Gemini Nano para revisar só no aparelho. Se seguir o chat, o uso da nuvem ainda exige permissão.',
    providerLabel: 'Modelo de revisão',
    followChat: (provider) => `Seguir chat (${provider})`,
    localUnavailable:
      'O Gemini Nano não está pronto neste aparelho. Consulte a aba Geral. A revisão não usará a nuvem.',
    contextError:
      'A caixa excede o contexto do Gemini Nano mesmo em partes. Nenhuma alteração foi aplicada.',
    confirmAllow: 'Autorizar texto',
    cloudTitle: 'Permissão de envio',
    openAiConfirmTitle: 'Enviar texto à OpenAI?',
    openAiConfirmDescription:
      'A OpenAI pode receber dados de itens, descrições e textos lidos de fotos e transcrições. Nenhum arquivo de foto ou áudio é enviado. É preciso ter uma chave neste navegador, e o uso é cobrado no seu projeto OpenAI.',
    googleConfirmTitle: 'Enviar texto ao Google AI?',
    googleConfirmDescription:
      'O Google AI pode receber dados de itens, descrições e textos lidos de fotos e transcrições. Nenhum arquivo de foto ou áudio é enviado.',
  },
  nanoModalities: { text: 'Chat e revisões', image: 'Imagens', audio: 'Áudios' },
  nanoShort: (state) =>
    ({
      checking: 'Verificando…',
      available: 'Pronto',
      downloadable: 'Precisa baixar',
      downloading: 'Baixando…',
      unavailable: 'Indisponível',
    })[state],
  nanoSetupLink: 'Configurar Gemini Nano',
  nanoSetupHint:
    'Confira a disponibilidade neste navegador e baixe o modelo para os recursos que pretende usar.',
  nanoDownloadFor: (mode) => `Baixar para ${mode}`,
  enabledLabel: 'Serviços de IA',
  enabledDescription:
    'Ativa os recursos de IA do app para sua conta. As permissões de envio de mídia são separadas.',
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
  providerLabel: 'Provedor do Assistente',
  providerHint:
    'Automático tenta o Gemini Nano, a OpenAI se houver chave neste navegador e, por fim, o Google AI. A escolha do chat não autoriza os envios das filas.',
  providerAuto: 'Automático',
  providerOpenAi: 'OpenAI (sua chave)',
  reviewOpenAiMissing: 'Adicione sua chave da OpenAI em Geral para usá-la nas revisões.',
  byok: {
    title: 'OpenAI (sua chave)',
    risk: 'A chave não é sincronizada. Quem tiver acesso ao perfil do navegador, ou uma extensão ou script malicioso, pode copiá-la. Use uma chave de projeto com permissões restritas e evite aparelhos compartilhados.',
    saved: 'Chave salva neste navegador',
    missing: 'Sem chave neste navegador',
    key: 'Chave de API da OpenAI',
    save: 'Salvar chave',
    remove: 'Remover chave',
    tier: 'Modo de processamento',
    flex: 'Flex · menor custo',
    standard: 'Padrão · menor espera',
    flexHint: 'Flex tem tarifa menor, mas pode demorar mais ou ficar temporariamente indisponível.',
    defaultHint: 'Padrão usa a tarifa normal da OpenAI e evita a espera adicional do Flex.',
    storageError: 'Não foi possível atualizar a configuração local.',
    model: (model) => `Modelo fixo: ${model}`,
    riskTitle: 'Guardar a chave no navegador tem riscos',
    billing:
      'Quando a OpenAI for usada, este navegador envia diretamente os dados do pedido e os resultados das ferramentas. O uso da API é cobrado no seu projeto OpenAI.',
    missingHint:
      'Sem uma chave, o modo Automático pula a OpenAI. Salvar uma chave a inclui como opção de uso pago no Automático.',
    savedHint: 'A chave salva não é exibida nem validada aqui. Preencha apenas para substituí-la.',
    replace: 'Nova chave de API da OpenAI',
  },
  providerAnthropic: 'Anthropic (servidor, em breve)',
  providerAiStudio: 'Google AI',
  providerLegacyCloud: 'Uso anterior na nuvem',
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
      desktop: 'Este recurso do Gemini Nano requer o Chrome para computador.',
      secure: 'Indisponível: abra o app em uma conexão segura (HTTPS).',
      browser:
        'O Gemini Nano não está disponível neste navegador. Use uma versão atualizada do Chrome para computador.',
      model:
        'O Chrome ainda não disponibilizou o modelo neste aparelho. Confira as configurações do navegador e o espaço livre.',
    },
    photosPreparation:
      'O app reduz a cópia usada na análise e remove seus metadados, como a localização. A foto original não muda.',
    photosTitle: 'Fila de fotos',
    photosHint:
      'A fila descreve fotos de caixas e itens e lê o texto visível. A análise é local por padrão. A fila funciona em qualquer tela enquanto uma aba do app estiver visível.',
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
      'Desligada por padrão. Se você permitir, o Google AI recebe uma cópia da foto quando a análise no aparelho falhar.',
    photosLocalOnly: 'Indisponível com o provedor Gemini Nano: ele só analisa fotos no aparelho.',
    photosFailureDetails: 'Ver fotos com falha',
    photosConfirmTitle: 'Enviar fotos ao Google AI?',
    photosConfirmDescription:
      'Se a análise no aparelho falhar, o Google AI receberá uma cópia da imagem, redimensionada e sem metadados, para descrevê-la e ler o texto visível. Isso vale para fotos pendentes e futuras de caixas e itens.',
    photosConfirmScope:
      'Vale para sua conta em todos os aparelhos. Desligue esta opção para impedir novos envios; isso não desfaz envios anteriores.',
    photosCancel: 'Cancelar',
    photosConfirmAllow: 'Autorizar fotos',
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
      cloud: 'O Google AI não conseguiu analisar a foto.',
      appCheck: 'Não foi possível verificar o acesso ao Google AI (App Check).',
      quota: 'O Google AI atingiu o limite de uso.',
      invalidResponse: 'A IA não retornou uma descrição e um texto válidos.',
      save: 'Não foi possível salvar o resultado.',
      timeout: 'O processamento demorou demais.',
    },
    photosAutoRetry: 'Mantenha o app visível para repetir as tentativas restantes.',
    photosRetryNow: 'Tentar agora',
  },
  mediaErrors: {
    clearErrors: 'Limpar erros',
    clearAndRetry: 'Limpar e recomeçar',
    clearTitle: 'Limpar erros desta fila?',
    clearDescription:
      'Os registros de erro serão apagados e as tentativas zeradas neste aparelho. Nenhum arquivo ou resultado salvo será apagado.',
    clearOnly: 'Só limpar',
    clearTiming:
      'Só limpar não inicia outra tentativa agora. A fila volta a verificar quando houver mudanças na réplica.',
    clearKeepsPaused: 'A fila continuará pausada até você selecionar Retomar.',
    cleared: 'Erros limpos neste aparelho.',
  },
  audio: {
    confirmAllow: 'Autorizar trechos',
    title: 'Fila de transcrição',
    hint: 'A fila cria transcrições dos áudios das caixas. A transcrição é local por padrão. A fila funciona em qualquer tela enquanto uma aba do app estiver visível.',
    noMove: 'Abra uma mudança compartilhada para transcrever áudios.',
    off: 'Ligue os Serviços de IA para transcrever áudios.',
    localWaiting:
      'Aguardando o Gemini Nano para áudio. Nenhuma gravação será enviada para transcrição na nuvem.',
    processing: 'Transcrevendo áudios…',
    done: 'Não há mais áudios pendentes.',
    scanError: 'Não foi possível buscar os áudios. Verifique a conexão e tente agora.',
    cloudLabel: 'Permitir transcrição de áudios na nuvem',
    cloudDescription:
      'Desligada por padrão. Se você permitir, o Google AI recebe os trechos que não puderem ser transcritos no aparelho.',
    localOnly: 'Indisponível com o provedor Gemini Nano: ele só transcreve no aparelho.',
    failureDetails: 'Ver áudios com falha',
    confirmTitle: 'Enviar trechos ao Google AI?',
    confirmDescription:
      'Se um trecho não puder ser transcrito no aparelho, ele será enviado ao Google AI para transcrição. A permissão inclui gravações pendentes e futuras das caixas.',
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
      cloud: 'O Google AI não conseguiu transcrever o trecho.',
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
  reindex: 'Refazer índice',
  confirmReindex:
    'Refazer o índice de busca de caixas, itens, fotos e áudios? Pode levar alguns minutos.',
  usageTitle: (month) => `Consumo de ${month}`,
  usageLoading: 'Carregando…',
  usageEmpty: 'Nenhum uso de IA neste mês.',
  usageCachedTokens: (uncached, cached) => `${uncached} novos + ${cached} reutilizados (cache)`,
  usageEstimatedTokens: (tokens) => `${tokens} (estimativa)`,
  usageLine: (provider, model, requests, tokens) =>
    `${provider} · ${model}: ${requests} requisições · ${tokens} tokens`,
  usageError: 'Não foi possível carregar o consumo.',
};

export default pt;
