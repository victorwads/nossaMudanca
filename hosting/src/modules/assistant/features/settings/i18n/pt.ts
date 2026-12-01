import type AiSettingsTranslation from './base';

const pt: AiSettingsTranslation = {
  unavailable: 'Entre com sua conta para usar os recursos de IA.',
  sectionsLabel: 'Seções de IA',
  headerProgress: (done, total) => `${done} de ${total}`,
  headerDownload: (percent) => `Baixando ${percent}%`,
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
    progress: (done, total) => `${done} de ${total} caixas revisadas`,
    failed: (count) => (count === 1 ? '1 caixa com falha' : `${count} caixas com falha`),
    exhausted: (count) =>
      count === 1
        ? '1 caixa atingiu o limite de tentativas.'
        : `${count} caixas atingiram o limite de tentativas.`,
    failureItem: (code) => `Caixa ${code}`,
    activationHint:
      'Uma caixa só entra na fila quando todas as descrições de fotos, leituras de texto e transcrições estiverem prontas.',
    modelTitle: 'Modelo da revisão',
    modelHint:
      'A revisão usa o mesmo provedor do Assistente. Escolha o Gemini Nano para revisar só no aparelho.',
    providerLabel: 'Provedor',
    followChat: (provider) => `Seguir chat (${provider})`,
    localUnavailable:
      'O Gemini Nano não está pronto neste aparelho. Consulte a aba Geral. A revisão não usará a nuvem.',
    contextError:
      'A caixa excede o contexto do Gemini Nano mesmo em partes. Nenhuma alteração foi aplicada.',
    allBoxesLabel: 'Revisar caixas de todos os membros',
    allBoxesDescription:
      'Desligado: revisa só as caixas em que você mexeu, para dois membros não revisarem a mesma caixa.',
    autoTitle: 'Revisão automática',
    autoQuestion: (codes) =>
      `Revise as caixas pendentes de revisão: ${codes}. Uma por vez, cadastre os itens e preencha o nome e a descrição da caixa quando faltarem.`,
    openConversation: 'Abrir conversa da revisão',
    running: (count) => (count === 1 ? '1 revisão em andamento' : `${count} revisões em andamento`),
    reasons: {
      auth: 'Chave inválida ou sem permissão',
      quota: 'Limite de uso do provedor atingido',
      credits: 'Sem créditos no provedor',
      spendCap: 'Limite de gasto da nuvem atingido',
      appCheck: 'Verificação do app falhou',
      unavailable: 'Provedor indisponível',
      timeout: 'Tempo esgotado',
      nano: 'O Gemini Nano falhou',
      nanoTools: 'O Gemini Nano não tem ferramentas ativadas neste navegador',
      notReviewed: 'A IA terminou sem marcar a caixa como revisada',
      stopped: 'Revisão interrompida',
      unknown: 'Erro desconhecido',
    },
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
  nanoDownloadFor: (mode) => `Baixar para ${mode}`,
  enabledLabel: 'Serviços de IA',
  enabledDescription:
    'Ativa os recursos de IA do app para sua conta. As permissões de envio de mídia são separadas.',
  embeddingsLabel: 'Busca inteligente no aparelho',
  embeddingsDescription: (megabytes) =>
    `Encontre caixas por significado. O app baixa o modelo (~${megabytes} MB) automaticamente e processa a busca no aparelho.`,
  modelIdle: 'Preparando a busca local…',
  modelOpening: 'Preparando o modelo…',
  modelDownloading: (percent, loaded, total) =>
    `Baixando o modelo: ${percent}% (${loaded} de ${total} MB)`,
  modelReady: (device) => `Modelo pronto (${device}).`,
  modelError: 'Não foi possível abrir o modelo. Tentaremos de novo mais tarde.',
  deviceWebGpu: 'WebGPU',
  deviceWasm: 'WASM',
  providerLabel: 'Provedor do Assistente',
  providerHint: 'As filas têm permissões de envio próprias.',
  providerAuto: 'Automático',
  providerOpenAi: 'OpenAI (sua chave)',
  reviewOpenAiMissing: 'Adicione sua chave da OpenAI em Geral para usá-la nas revisões.',
  reviewAnthropicMissing: 'Adicione sua chave da Anthropic em Geral para usá-la nas revisões.',
  anthropic: {
    title: 'Anthropic (sua chave)',
    saved: 'Chave salva na conta',
    missing: 'Sem chave na conta',
    key: 'Chave de API da Anthropic',
    replace: 'Nova chave de API da Anthropic',
    save: 'Salvar chave',
    remove: 'Remover chave',
    requiredHint: 'Cole sua chave para usar o Assistente com a Anthropic.',
    missingHint: 'Sem chave, o Automático pula a Anthropic. O uso é cobrado no seu projeto.',
    savedHint: 'A chave salva não é exibida nem validada aqui. Preencha apenas para substituí-la.',
    accountHint: 'A chave fica na sua conta e sincroniza nos aparelhos em que você entrar.',
    loading: 'Carregando chave da conta…',
    syncing: 'Sincronizando chave…',
    readError: 'Não foi possível ler a chave da conta.',
    storageError:
      'Não foi possível concluir a alteração da chave. Verifique a conexão e tente novamente.',
    modelLabel: 'Modelo',
    modelHint:
      'Vale para o chat, as revisões e a análise de fotos. Sem uma escolha, o app usa o Haiku mais recente disponível na sua conta. Gravações não usam a Anthropic: ela não recebe áudio.',
    riskTitle: 'Riscos de guardar uma chave de API',
    risk: 'Pessoas com acesso à sua conta, ao perfil do navegador ou a scripts e extensões maliciosas podem copiar a chave. Use uma chave de workspace restrita. Organizações com retenção zero de dados ou chave de criptografia própria bloqueiam chamadas diretas do navegador.',
    billing:
      'Quando a Anthropic for usada, este navegador envia diretamente os dados do pedido e os resultados das ferramentas. O uso da API é cobrado no seu projeto Anthropic.',
    removeDescription:
      'Remover da conta e dos aparelhos sincronizados? Isso não revoga a chave na Anthropic.',
    cancel: 'Cancelar',
  },
  byok: {
    title: 'OpenAI (sua chave)',
    risk: 'Pessoas com acesso à sua conta, ao perfil do navegador ou a scripts e extensões maliciosas podem copiar a chave. Use uma chave de projeto restrita.',
    saved: 'Chave salva na conta',
    missing: 'Sem chave na conta',
    key: 'Chave de API da OpenAI',
    save: 'Salvar chave',
    remove: 'Remover chave',
    tier: 'Modo de processamento',
    flex: 'Flex · menor custo',
    standard: 'Padrão · menor espera',
    flexHint: 'Flex tem tarifa menor, mas pode demorar mais ou ficar temporariamente indisponível.',
    defaultHint: 'Padrão usa a tarifa normal da OpenAI e evita a espera adicional do Flex.',
    storageError:
      'Não foi possível concluir a alteração da chave. Verifique a conexão e tente novamente.',
    modelLabel: 'Modelo',
    modelHint:
      'Vale para o chat, as revisões e a análise de fotos. Sem uma escolha, o app usa o Luna mais recente disponível na sua conta.',
    modelAudioHint: (model) =>
      `Gravações usam o modelo de transcrição ${model}, que não depende desta escolha.`,
    riskTitle: 'Riscos de guardar uma chave de API',
    billing:
      'Quando a OpenAI for usada, este navegador envia diretamente os dados do pedido e os resultados das ferramentas. O uso da API é cobrado no seu projeto OpenAI.',
    missingHint: 'Sem chave, o Automático pula a OpenAI. O uso é cobrado no seu projeto.',
    requiredHint: 'Cole sua chave para usar o Assistente com OpenAI.',
    savedHint: 'A chave salva não é exibida nem validada aqui. Preencha apenas para substituí-la.',
    replace: 'Nova chave de API da OpenAI',
    accountHint: 'A chave fica na sua conta e sincroniza nos aparelhos em que você entrar.',
    loading: 'Carregando chave da conta…',
    syncing: 'Sincronizando chave…',
    readError: 'Não foi possível ler a chave da conta.',
    legacy: 'Chave antiga neste navegador',
    migrate: 'Sincronizar chave antiga',
    legacyHint:
      'Esta chave está salva só neste navegador. Sincronize para usá-la em todos os aparelhos.',
    legacyFieldHint: 'Ou cole outra chave para salvá-la direto na conta.',
    removeLegacyDescription:
      'Remover a chave antiga deste navegador? Isso não revoga a chave na OpenAI.',
    migrateDescription:
      'Copiar para a sua conta a chave que já existe neste navegador? Após salvar, o app remove a cópia antiga do navegador.',
    removeDescription:
      'Remover da conta e dos aparelhos sincronizados? Isso não revoga a chave na OpenAI.',
    cancel: 'Cancelar',
  },
  mediaRoute: (steps) => `Ordem de análise neste aparelho: ${steps}.`,
  providerAnthropic: 'Anthropic (sua chave)',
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
    clearAndRetry: 'Limpar e tentar de novo',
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
  usageTitle: 'Consumo de IA',
  usageSummary: (month, tokens) => `${month} · ${tokens} tokens`,
  usageLoading: 'Carregando…',
  usageEmpty: 'Nenhum uso de IA neste mês.',
  usageMonth: 'Mês',
  usageTable: (month) => `Consumo de IA em ${month}`,
  usageColumns: {
    provider: 'Provedor · modelo',
    requests: 'Requisições',
    input: 'Entrada (sem cache)',
    cached: 'Em cache',
    output: 'Saída',
    total: 'Total de tokens',
  },
  usageTotal: 'Total do mês',
  usageEstimated: 'Valor estimado',
  usageNotes: {
    estimated: '≈ estimativa do Gemini Nano, inclusive no total do mês.',
    noOutput: '— não se aplica ou não foi registrado.',
    columns: 'Total de tokens = entrada sem cache + entrada em cache + saída.',
  },
  usageError: 'Não foi possível carregar o consumo.',
};

export default pt;
