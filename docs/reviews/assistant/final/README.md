# Revisão integrada do Assistente

A tarefa principal é encontrar algo na mudança e continuar a conversa sem perder a resposta. Na composição anterior, o campo de mensagem cobria parte da mídia e da última resposta. Em 360 px, as ações também empurravam o selo Beta para outra linha.

- **Cabeçalho:** ficou só *Conversas*. A leitura automática continua à vista no rodapé, desligada por padrão. *Opções* reúne a seleção de voz, o aviso do Nano e a referência de ferramentas.
- **Leitura:** histórico e campo de mensagem ocupam áreas distintas. Voltar a uma mensagem não arrasta a página a cada novo trecho. Em janelas muito baixas, a página volta a rolar normalmente.
- **Resultados:** a miniatura compacta ficou ao lado da origem clicável. Destaques, player e cartões seguem a mesma coluna da resposta; o chevron indica navegação interna.
- **Escrita:** o texto de exemplo cabe em uma linha a 360 px, com microfone e envio de 44 px. Um histórico reaberto com IA desligada explica como voltar a responder, sem oferecer um campo que não envia.

| Captura | Antes | Depois |
| --- | --- | --- |
| 360 px · claro | [Antes](before-360-light-pt.png) | [Depois](after-360-light-pt.png) |
| 360 px · escuro | [Antes](before-360-dark-pt.png) | [Depois](after-360-dark-pt.png) |
| 1440 px · claro | [Antes](before-1440-light-pt.png) | [Depois](after-1440-light-pt.png) |
| 1440 px · escuro | [Antes](before-1440-dark-pt.png) | [Depois](after-1440-dark-pt.png) |

[Resposta no celular](after-reply-360-dark.png) · [Opções](after-options-360-dark.png) · [Conversa vazia](after-empty-360-dark.png) · [Inglês: celular](after-360-dark-en.png) e [desktop](after-1440-dark-en.png).

**Como foi validado:** Chrome no Docker web existente, conta anônima e histórico sintético salvo no emulador Firestore. A fixture de mídia resolve uma textura do catálogo e um WAV de três segundos somente no navegador de teste. A conversa foi mantida em português nos dois idiomas para distinguir conteúdo salvo de rótulos traduzidos. Não houve chamada a um modelo nem uso de dados de produção.

- 20 combinações de largura (360, 390, 768, 1024 e 1440 px), tema e idioma, sem rolagem horizontal. Contraste do texto de exemplo do campo: 5,59:1 no tema claro e 7,13:1 no escuro.
- Teclado: histórico com End, detalhe da ferramenta com Enter/Espaço, busca na gaveta, retorno de foco com Escape, tabulação campo → microfone → envio, Shift+Enter para quebrar linha. Player reproduziu a fixture; a leitura automática persistiu após recarregar.
- Árvore de acessibilidade: título, histórico nomeado (`log`), autoria, descrição da imagem, nomes dos links e controles, diálogos nomeados e estado pressionado da leitura automática. Sem teste auditivo com VoiceOver/TalkBack ou microfone físico.
- Checks: lint, typecheck, build e paridade MCP/WebMCP aprovados. Com os emuladores, **301 testes passaram, nenhum pulado**.
