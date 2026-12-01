# Revisão externa do compositor do Assistente

Em 360 px, o placeholder em português quebrava em duas linhas, e o aviso de IA ficava separado do seletor por falta de largura. O rótulo «Gemini Nano · no aparelho» também escondia a possibilidade de envio à nuvem no modo Automático.

- **Destino antes do envio.** O seletor mostra **No aparelho**, **Na nuvem**, **Aparelho ou nuvem** ou **Indisponível**. O diálogo mantém o modelo e explica o fallback; a escolha e o roteamento permanecem os mesmos.
- **Campo na última linha.** Aviso e controles ficam acima. A linha mede 44 px em repouso, com `Mensagem…` / `Message…` e 4 px até a navegação inferior ou borda da janela. O microfone indisponível durante a resposta conserva seu espaço; Enviar/Parar não mudam de posição.
- **Sugestões discretas.** Texto sem moldura, apenas em conversa vazia. A indicação de que enviam à nuvem está visível e associada a cada botão na árvore acessível.

| Cenário | Antes | Depois |
| --- | --- | --- |
| 360 px · claro · PT | [Antes](before-360-light-pt-empty.png) | [Depois](after-360-light-pt-empty.png) |
| 360 px · escuro · PT | [Antes](before-360-dark-pt-empty.png) | [Depois](after-360-dark-pt-empty.png) |
| 1440 px · claro · PT | [Antes](before-1440-light-pt-empty.png) | [Depois](after-1440-light-pt-empty.png) |
| 1440 px · escuro · PT | [Antes](before-1440-dark-pt-empty.png) | [Depois](after-1440-dark-pt-empty.png) |
| 360 px · escuro · EN, nuvem | [Antes](before-360-dark-en-cloud.png) | [Depois](after-360-dark-en-cloud.png) |
| 1440 px · escuro · EN, nuvem | [Antes](before-1440-dark-en-cloud.png) | [Depois](after-1440-dark-en-cloud.png) |

Seletor aberto: [PT](after-model-360-pt.png) · [EN](after-model-360-en.png).

**Validação:** `AssistantPage` e Design System reais compilados com ViewModel de fixture, sem subir outro Docker nem chamar modelos. Foram 96 combinações (360, 390, 768, 769, 1024 e 1440 px × claro/escuro × PT/EN × vazio, nuvem, aparelho e ocupado), sem overflow horizontal e com alvos de pelo menos 44 px.

Teclado nos dois idiomas: Tab, Enter e Escape nos diálogos, retorno de foco, Shift+Enter no campo, Espaço para alternar leitura automática e parar a resposta. Verifiquei a troca de opção do seletor nativo e a descrição das sugestões na árvore de acessibilidade. Sem teste auditivo com leitor de tela nem ditado com microfone físico.

**Checks:** lint, typecheck, build e paridade MCP/WebMCP aprovados. Testes: 332 passaram; 20 suítes/casos que exigem emulador foram pulados.
