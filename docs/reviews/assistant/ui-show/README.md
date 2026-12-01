# Revisão externa: referências no Assistente

Antes, as fotos ocupavam a conversa em tamanho grande e empurravam a resposta para baixo. Não ficava claro quais cartões faziam parte da resposta nem quantos itens haviam sido selecionados.

- **Primeiro, a resposta.** O texto aparece antes do bloco **Referências**. A rolagem automática mantém o início da resposta em vista quando o bloco é alto, sem interromper quem voltou para ler mensagens anteriores.
- **Um bloco por resposta.** Seleções consecutivas do `ui_show` são agrupadas; fotos vizinhas usam uma grade de comparação. A ordem da seleção é preservada e os resultados comuns de ferramentas continuam recolhidos.
- **Legenda, origem e transcrição têm funções distintas.** A legenda fica junto à mídia; o link identifica a caixa ou o item de origem. O player continua acessível, e a transcrição abre sob demanda. Se a mídia estiver indisponível, o link de origem permanece.
- **Histórico compatível.** `assistant_show_image`, `assistant_show_audio` e `assistant_show_entities` usam a mesma apresentação. Nenhum registro, contrato de ferramenta ou serviço foi alterado.

| Largura e tema | Antes | Depois |
| --- | --- | --- |
| 360 px · claro | [Antes](before-360-light-pt.png) | [Depois](after-360-light-pt.png) |
| 360 px · escuro | [Antes](before-360-dark-pt.png) | [Depois](after-360-dark-pt.png) |
| 1440 px · claro | [Antes](before-1440-light-pt.png) | [Depois](after-1440-light-pt.png) |
| 1440 px · escuro | [Antes](before-1440-dark-pt.png) | [Depois](after-1440-dark-pt.png) |

[360 px em inglês: antes](before-360-dark-en.png) / [depois](after-360-dark-en.png) · [1440 px em inglês: antes](before-1440-dark-en.png) / [depois](after-1440-dark-en.png) · [Conversa antiga](after-legacy.png) · [Transcrição por teclado](after-transcript-360-dark.png).

**Validação.** O Docker web existente ficou intermitente; as capturas comparáveis usam a `AssistantPage` real, o Design System e o i18n do app, compilados com um ViewModel e mídias de fixture servidos pelo navegador de teste. Sem outro servidor ou Docker, sem IA real e sem acesso a dados de produção. A fixture mantém mensagens e legendas salvas em português ao trocar a interface para inglês.

- 20 combinações (360, 390, 768, 1024 e 1440 px × PT/EN × claro/escuro), sem rolagem horizontal no histórico. Foram conferidos os oito tipos de cartão, foto e áudio, mídia indisponível, seleção legada e ausência de cartões automáticos.
- O player reproduziu a fixture. Enter/Espaço abriram/fecharam a transcrição. A árvore de acessibilidade confirmou o grupo nomeado, os links e a ordem texto → referências; não foi feito teste auditivo com leitor de tela.
- Typecheck, build e paridade MCP/WebMCP aprovados. A suíte teve 327 testes aprovados e 19 de emulador pulados. Lint completo aprovado em checkout isolado, pois a árvore compartilhada continha edições não publicadas no viewer 3D.
