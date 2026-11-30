import type ChatTranslation from './base';

const pt: ChatTranslation = {
  title: 'Assistente',
  subtitle: 'Converse com a IA sobre a sua mudança.',
  beta: 'Beta',
  disclaimer: 'A IA pode errar: confira o que importa.',
  nanoNotice: 'Use o Chrome no computador para processar imagens e usar o Gemini Nano no aparelho.',
  responseSource: (provider, model) => `${provider} · ${model}`,
  conversationLabel: 'Conversa com o assistente',
  you: 'Você',
  assistant: 'Assistente',
  typing: 'O assistente está escrevendo',
  composerLabel: 'Mensagem para o assistente',
  placeholder: 'Pergunte algo sobre a mudança…',
  send: 'Enviar',
  stop: 'Parar',
  newConversation: 'Nova conversa',
  emptyTitle: 'Como posso ajudar?',
  emptyDescription:
    'Pergunte onde está alguma coisa, peça um resumo ou para criar caixas e itens. Antes de alterar dados eu peço a sua confirmação.',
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
  tool: {
    args: 'Argumentos',
    result: 'Resultado',
    titles: {},
    duration: (value) => `${value} ms`,
    running: (name) => `Executando ${name}…`,
    awaiting: (name) => `${name} · Aguardando sua confirmação`,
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
