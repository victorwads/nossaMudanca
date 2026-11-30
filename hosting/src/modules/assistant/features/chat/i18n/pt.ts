import type ChatTranslation from './base';

const pt: ChatTranslation = {
  title: 'Assistente',
  subtitle: 'Converse com a IA sobre a sua mudança.',
  beta: 'Beta',
  poweredBy: (model) =>
    `Gemini (${model}) pelo Firebase AI Logic. A IA pode errar: confira o que importa.`,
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
    running: 'Executando…',
    awaiting: 'Aguardando sua confirmação',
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
    appCheck: 'O app não passou na verificação do App Check. Atualize a página e tente de novo.',
    quota: 'Limite de uso da IA atingido. Tente de novo mais tarde.',
    unavailable: 'O serviço de IA está indisponível agora. Tente de novo em instantes.',
    unknown: 'Não consegui falar com a IA. Verifique a conexão e tente de novo.',
    stopped: 'Resposta interrompida.',
    history: 'Não foi possível carregar o histórico deste aparelho.',
  },
};

export default pt;
