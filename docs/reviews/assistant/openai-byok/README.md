# Revisão externa · OpenAI com chave própria

Antes, um único aviso misturava acesso à chave, envio de dados e cobrança; o campo parecia igual com e sem chave. A confirmação de Revisões ainda citava Google AI com OpenAI selecionada.

- **Geral:** separa risco de armazenamento no navegador, dados enviados e cobrança no projeto OpenAI. Mostra se há uma chave, mas não exibe o valor nem indica que foi validado. O campo mascarado serve para cadastrar ou substituir; após remover, o foco volta ao campo. O modelo fixo `gpt-6-luna` é explícito.
- **Processamento:** Flex tem tarifa menor, mas pode responder mais devagar ou ficar indisponível; Padrão usa a tarifa regular. Não há promessa de preço fixo nem de tempo de resposta.
- **Assistente:** Automático informa a ordem Gemini Nano → OpenAI (se houver chave neste navegador) → Google AI. A opção OpenAI continua no seletor; o estado sem chave aponta para as configurações.
- **Revisões:** a confirmação identifica a OpenAI quando ela é a única opção selecionada. Se seguir o chat em Automático, explica os dois possíveis destinos na nuvem. A autorização continua separada e cobre texto, não os arquivos de fotos ou áudios.
- **Consumo:** distingue tokens sem cache dos tokens de entrada reaproveitados; são contagens de uso, não valores cobrados. Nenhum serviço, roteamento ou cálculo foi alterado.

| Superfície | Celular · 360 px · escuro · pt | Desktop · 1440 px · claro · en |
| --- | --- | --- |
| Sem chave | [Antes](before-no-key-360-pt.png) · [Depois](after-no-key-360-pt.png) | [Antes](before-no-key-1440-en.png) · [Depois](after-no-key-1440-en.png) |
| Chave salva | [Antes](before-saved-key-360-pt.png) · [Depois](after-saved-key-360-pt.png) | [Antes](before-saved-key-1440-en.png) · [Depois](after-saved-key-1440-en.png) |
| Seletor do Assistente | [Antes](before-chat-360-pt.png) · [Depois](after-chat-360-pt.png) | [Antes](before-chat-1440-en.png) · [Depois](after-chat-1440-en.png) |
| Consentimento em Revisões | [Antes](before-reviews-360-pt.png) · [Depois](after-reviews-360-pt.png) | [Antes](before-reviews-1440-en.png) · [Depois](after-reviews-1440-en.png) |
| Consumo | [Antes](before-usage-360-pt.png) · [Depois](after-usage-360-pt.png) | [Antes](before-usage-1440-en.png) · [Depois](after-usage-1440-en.png) |

## Validação

Chrome em `localhost:2300`, usando o Docker existente e dados sintéticos no emulador. Foram validadas 100 combinações de superfície, idioma (pt/en), tema (claro/escuro) e largura (360, 390, 768, 1024 e 1440 px), sem rolagem horizontal. Testei salvar e remover a chave fictícia, alternar Flex/Padrão, abrir o seletor, ler o consumo com cache e cancelar o consentimento por Esc com retorno de foco. A chave nunca foi real e as chamadas externas aos provedores foram bloqueadas no perfil de teste.

Lint, typecheck, build e paridade MCP/WebMCP passaram. Na suíte de hosting, 374 testes passaram e 20 foram ignorados.
