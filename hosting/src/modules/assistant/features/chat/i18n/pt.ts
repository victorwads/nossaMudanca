import type ChatTranslation from './base';

const pt: ChatTranslation = {
  title: 'Assistente',
  subtitle: 'Converse com a IA sobre a sua mudança.',
  beta: 'Beta',
  disclaimer: 'A IA pode errar: confira o que importa.',
  responseSource: (provider, model) => `${provider} · ${model}`,
  conversationLabel: 'Conversa com o assistente',
  you: 'Você',
  assistant: 'Assistente',
  typing: 'O assistente está escrevendo',
  voice: {
    holdHint: 'Segure para falar',
    recording: 'Gravando… Solte para enviar ou arraste para fora para cancelar.',
    processing: 'Finalizando o ditado…',
    cancelled: 'Ditado cancelado.',
    permissionDenied: 'Microfone bloqueado. Permita o acesso nas configurações do navegador.',
    microphoneMissing: 'Nenhum microfone disponível. Conecte um microfone ou digite a mensagem.',
    noSpeech: 'Não ouvi nada. Segure o microfone enquanto fala.',
    dictationFailed: 'Não foi possível ditar. Tente novamente ou digite a mensagem.',
    dictationUnsupported: 'O ditado não está disponível neste navegador. Digite sua mensagem.',
    read: 'Ler em voz alta',
    stop: 'Parar leitura',
    auto: 'Ler respostas automaticamente',
    playbackFailed: 'Não foi possível ler a resposta. Tente o botão de leitura na mensagem.',
    playbackUnsupported: 'A leitura em voz alta não está disponível neste navegador.',
  },
  composerLabel: 'Mensagem para o assistente',
  placeholder: 'Pergunte algo sobre a mudança…',
  send: 'Enviar',
  stop: 'Parar',
  newConversation: 'Nova conversa',
  emptyTitle: 'Como posso ajudar?',
  emptyDescription: 'Encontre seus itens ou organize as caixas. Você confirma qualquer alteração.',
  suggestionsLabel: 'Sugestões',
  suggestions: [
    { id: 'hdmi', label: 'Onde está o cabo HDMI?', prompt: 'Quais caixas têm cabo HDMI?' },
    { id: 'summary', label: 'Resumo da mudança', prompt: 'Faça um resumo da mudança.' },
    { id: 'fragile', label: 'Caixas frágeis', prompt: 'Quais caixas são frágeis?' },
    {
      id: 'pending',
      label: 'O que falta processar?',
      prompt: 'Quais fotos e áudios ainda estão pendentes?',
    },
  ],
  entities: {
    label: 'Atalhos da mudança',
    type: {
      box: 'Caixa',
      item: 'Item',
      truck: 'Transporte',
      apartment: 'Novo lar',
      room: 'Cômodo',
      furniture: 'Móvel',
      material: 'Material',
      model: 'Modelo',
    },
  },
  media: {
    photo: 'Foto',
    audio: 'Áudio',
    item: 'Item',
    openBox: 'Ir para a caixa',
    openItem: 'Ir para o item',
    loading: 'Carregando mídia…',
    unavailable: 'Mídia indisponível',
    noTranscript: 'Sem transcrição disponível.',
  },
  tool: {
    args: 'Argumentos',
    result: 'Resultado',
    unknown: 'Atividade do assistente',
    duration: (value) => `${value} ms`,
    running: 'Em andamento',
    awaiting: 'Aguardando confirmação',
    done: 'Concluído',
    error: 'Falhou',
    rejected: 'Recusado',
    confirm: 'Confirmar',
    reject: 'Recusar',
  },
  unavailable: {
    localTitle: 'Assistente indisponível no modo local',
    localDescription:
      'Entre com a sua conta e abra uma mudança compartilhada para usar o assistente.',
    disabledTitle: 'Serviços de IA desligados',
    disabledDescription:
      'Ligue "Serviços de IA" nas configurações para conversar com o assistente.',
    openSettings: 'Abrir configurações',
  },
  errors: {
    nanoUnavailable:
      'O Gemini Nano não está pronto neste aparelho. Veja a disponibilidade em Configurações > IA.',
    nanoNeedsTools:
      'Esta pergunta precisa de ferramentas. Selecione Automático, Vertex AI ou AI Studio nas configurações.',
    appCheck: 'O app não passou na verificação do App Check. Atualize a página e tente de novo.',
    quota: (provider) =>
      `Limite de uso em ${provider} atingido. Confira a cota do projeto ou tente mais tarde.`,
    credits: (provider) =>
      `Créditos esgotados ou faturamento desativado em ${provider}. Confira o faturamento do projeto.`,
    unavailable: (provider) =>
      `${provider} está indisponível. Confira se o serviço está ativo no projeto ou tente mais tarde.`,
    serverSoon: (provider) =>
      `${provider} ainda não está disponível. Escolha Automático, AI Studio ou Vertex AI nas configurações.`,
    openAiStudioBilling: 'Abrir faturamento do AI Studio',
    openVertex: 'Abrir Vertex AI no Google Cloud',
    unknown: 'Não consegui falar com a IA. Verifique a conexão e tente de novo.',
    stopped: 'Resposta interrompida.',
    history: 'Não foi possível carregar o histórico deste aparelho.',
  },
};

export default pt;
