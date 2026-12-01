# Revisão externa · Gemini Nano nas configurações de IA

Antes, o painel repetia a mesma explicação para cada modalidade e o atalho das abas secundárias mostrava novamente um status, sem levar direto ao Nano. O erro no Assistente concentrava a instrução técnica num único parágrafo.

- Em **Geral**, um único cartão separa as três modalidades, seus estados e os downloads disponíveis. Cada estado é textual e anunciado, e orientações idênticas não se repetem.
- **Pesquisa, Imagens, Áudios e Revisões** usam o mesmo atalho secundário **Configurar Gemini Nano**. O link abre Geral e coloca o foco no próprio título do painel, sem alterar a escolha do provedor.
- Quando o Nano de texto está disponível, mas faltam as ferramentas locais, Geral mostra a instrução separada com endereço copiável e confirmação anunciada. A mensagem do chat explica o que bloqueou a resposta, o que ativar e quando tentar novamente. O roteamento do modelo não foi modificado.

| Aba | Celular · 360 px · escuro · pt | Desktop · 1440 px · claro · en |
| --- | --- | --- |
| Geral | [Antes](before-general-360-pt.png) · [Depois](after-general-360-pt.png) | [Antes](before-general-1440-en.png) · [Depois](after-general-1440-en.png) |
| Pesquisa | [Antes](before-search-360-pt.png) · [Depois](after-search-360-pt.png) | [Antes](before-search-1440-en.png) · [Depois](after-search-1440-en.png) |
| Imagens | [Antes](before-images-360-pt.png) · [Depois](after-images-360-pt.png) | [Antes](before-images-1440-en.png) · [Depois](after-images-1440-en.png) |
| Áudios | [Antes](before-audio-360-pt.png) · [Depois](after-audio-360-pt.png) | [Antes](before-audio-1440-en.png) · [Depois](after-audio-1440-en.png) |
| Revisões | [Antes](before-reviews-360-pt.png) · [Depois](after-reviews-360-pt.png) | [Antes](before-reviews-1440-en.png) · [Depois](after-reviews-1440-en.png) |

[Instrução e cópia da flag (pt)](flag-360-pt.png) · [Instrução em desktop (en)](flag-1440-en.png) · [Erro no chat (pt)](chat-error-pt.png) · [Erro no chat (en)](chat-error-en.png).

Chrome no Docker existente: 100 combinações de aba, pt/en, claro/escuro e larguras 360, 390, 768, 1024 e 1440 px, sem rolagem horizontal. Verifiquei Enter nos quatro atalhos, destino e foco no título e alvo mínimo de 44 px. Simulei a Prompt API disponível sem suporte a ferramentas para testar a cópia pelo teclado, o retorno acessível e o erro real renderizado pelo chat, sem baixar um modelo nem ativar flags no navegador do usuário.

Typecheck, build, paridade MCP/WebMCP e testes passaram (348 passaram, 20 ignorados). ESLint e Prettier dos arquivos da revisão e testes das regras de lint passaram. O lint global apontou erros em alterações paralelas da referência de ferramentas e do Design System do chat.
