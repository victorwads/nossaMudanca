# Revisão externa: velocidade de leitura

A intenção é ajustar rapidamente o ritmo da leitura e poder voltar a **1×** sem procurar o início do trilho. Antes, o valor se confundia com o título, o slider tinha só 16 px de altura, e não havia indicação visual dos limites ou do passo.

- O valor atual ganhou posição fixa à direita e formatação local: **1,3×** em português, **1.3×** em inglês. O trilho mostra **1×–3×**; abaixo dele, o passo de **0,1×** e a ação de voltar para **1×** ficam na mesma linha.
- O slider nativo e o botão têm área interativa de 44 px de altura. Há foco visível e, depois de voltar a 1×, o foco retorna ao slider em vez de se perder ao desabilitar o botão.
- O slider tem nome estável, descrição do passo e `aria-valuetext` localizado. O valor visual não é uma região viva separada. A faixa, o passo, o padrão de 1,3× e a persistência não mudaram.

| Largura e tema | Português | Inglês |
| --- | --- | --- |
| 360 px · claro | [Antes](before-360-light-pt.png) · [Depois](after-360-light-pt.png) | [Antes](before-360-light-en.png) · [Depois](after-360-light-en.png) |
| 360 px · escuro | [Antes](before-360-dark-pt.png) · [Depois](after-360-dark-pt.png) | [Antes](before-360-dark-en.png) · [Depois](after-360-dark-en.png) |
| 1440 px · claro | [Antes](before-1440-light-pt.png) · [Depois](after-1440-light-pt.png) | [Antes](before-1440-light-en.png) · [Depois](after-1440-light-en.png) |
| 1440 px · escuro | [Antes](before-1440-dark-pt.png) · [Depois](after-1440-dark-pt.png) | [Antes](before-1440-dark-en.png) · [Depois](after-1440-dark-en.png) |

[Foco a 360 px, PT](after-focus-360-pt.png) · [Foco a 360 px, EN](after-focus-360-en.png).

**Validação:** Chrome, Docker web existente e mudança fictícia no emulador, sem chamadas de IA. As 20 combinações (360, 390, 768, 1024 e 1440 px × claro/escuro × PT/EN) não tiveram rolagem horizontal no diálogo. Testei Tab, setas (1,3 → 1,4 → 1,3), Home/End (1×/3×), reset com Espaço, Escape, clique no trilho e persistência ao recarregar. Em cores forçadas, o desenho nativo é preservado.

Contraste medido (claro/escuro): valor **7,46:1 / 7,75:1**; trilho inativo **3,78:1 / 5,27:1**. A árvore de acessibilidade do Chrome mostrou o nome, o valor numérico, os limites e o passo associado. O texto por extenso foi verificado no DOM; não foi feito teste auditivo com leitor de tela.

**Checks:** lint, typecheck, build e paridade MCP/WebMCP aprovados. Com os emuladores, 319 testes passaram, sem skips.
