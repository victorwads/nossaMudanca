# Revisão externa · Google AI como única opção na nuvem

Antes, o rótulo de Automático no seletor mudava conforme a disponibilidade do Nano, a revisão falava em “provedor do chat” e os diálogos não mostravam o destino com o mesmo destaque.

- O seletor do Assistente tem três opções com nomes estáveis: **Automático**, **Gemini Nano** e **Google AI**. A descrição explica que Automático tenta o Nano primeiro e usa Google AI se necessário; se o Nano não está pronto, o texto indica o destino da próxima mensagem.
- Os consentimentos de fotos, áudio e revisões usam o mesmo diálogo acessível, com **Cancelar** em foco e **Google AI** no título. Distinguem cópias redimensionadas de fotos, trechos de gravações e somente texto de revisão. As permissões continuam independentes, desligadas por padrão e revogáveis. O seletor do chat não concede essas permissões.
- O consumo mensal ocupa a largura da seção. **Google AI** e **Gemini Nano** têm nomes distintos; o consumo anterior na nuvem permanece separado, sem reatribuir dados históricos ao Google AI.

| Superfície | 360 px · escuro · pt | 1440 px · claro · en |
| --- | --- | --- |
| Seletor do Assistente | [Antes](before-chat-360-dark-pt.png) · [Depois](after-chat-360-dark-pt.png) | [Antes](before-chat-1440-light-en.png) · [Depois](after-chat-1440-light-en.png) |
| Geral e consumo | [Antes](before-general-360-dark-pt.png) · [Depois](after-general-360-dark-pt.png) | [Antes](before-general-1440-light-en.png) · [Depois](after-general-1440-light-en.png) |
| Pesquisa | [Antes](before-search-360-dark-pt.png) · [Depois](after-search-360-dark-pt.png) | [Antes](before-search-1440-light-en.png) · [Depois](after-search-1440-light-en.png) |
| Consentimento de fotos | [Antes](before-images-360-dark-pt.png) · [Depois](after-images-360-dark-pt.png) | [Antes](before-images-1440-light-en.png) · [Depois](after-images-1440-light-en.png) |
| Consentimento de áudio | [Antes](before-audio-360-dark-pt.png) · [Depois](after-audio-360-dark-pt.png) | [Antes](before-audio-1440-light-en.png) · [Depois](after-audio-1440-light-en.png) |
| Consentimento de revisão | [Antes](before-reviews-360-dark-pt.png) · [Depois](after-reviews-360-dark-pt.png) | [Antes](before-reviews-1440-light-en.png) · [Depois](after-reviews-1440-light-en.png) |

## Validação

Chrome em `localhost:2300`, usando o Docker existente e dados sintéticos no emulador: 120 combinações de seis superfícies, pt/en, claro/escuro e 360, 390, 768, 1024 e 1440 px. Verifiquei nomes das três opções, consumo atual/local/histórico, opt-ins desligados, Escape com retorno de foco, descrição acessível e ausência de rolagem horizontal. Nenhuma inferência de nuvem foi solicitada.

A busca por Vertex no código ativo encontrou o identificador legado usado para ler preferências ou rotular consumo antigo, além dos testes de compatibilidade. A documentação histórica e capturas de revisões anteriores foram preservadas. O link de faturamento do Google AI Studio continua nomeando o serviço externo de destino.

Lint, typecheck, build e paridade MCP/WebMCP passaram no checkout isolado da revisão; 359 testes passaram e 20 foram ignorados.
