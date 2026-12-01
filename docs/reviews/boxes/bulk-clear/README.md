# Revisão externa · Remoção em lote dos textos de IA

Antes, a ação aparecia logo abaixo das abas com o mesmo X usado para remover um campo. Isso dava destaque a uma ação rara e não deixava clara a diferença de escopo. Agora ela fica no fim da caixa, em **Reprocessar mídia**, recolhida por padrão. O X dos campos continua sendo a alternativa para remover um único texto.

O diálogo usa a mesma confirmação do Design System, com **Cancelar** em foco, ação destrutiva identificada por texto e retorno de foco ao cancelar. Mostra o código da caixa e três contagens separadas: descrições, textos lidos em fotos e transcrições. Explica que a mídia volta para as filas, sem apagar fotos, gravações ou textos manuais. A revisão não mudou a operação, a seleção dos campos nem as regras de acesso.

| Perfil | Localização da ação | Confirmação |
| --- | --- | --- |
| Celular · escuro · pt | [Antes](before-action-360-dark-pt.png) · [Depois](after-action-360-dark-pt.png) | [Antes](before-confirm-360-dark-pt.png) · [Depois](after-confirm-360-dark-pt.png) |
| Celular · claro · en | [Antes](before-action-360-light-en.png) · [Depois](after-action-360-light-en.png) | [Antes](before-confirm-360-light-en.png) · [Depois](after-confirm-360-light-en.png) |
| Desktop · claro · pt | [Antes](before-action-1440-light-pt.png) · [Depois](after-action-1440-light-pt.png) | [Antes](before-confirm-1440-light-pt.png) · [Depois](after-confirm-1440-light-pt.png) |
| Desktop · escuro · en | [Antes](before-action-1440-dark-en.png) · [Depois](after-action-1440-dark-en.png) | [Antes](before-confirm-1440-dark-en.png) · [Depois](after-confirm-1440-dark-en.png) |

## Validação

As capturas antes e depois são do Chrome no Docker existente (`localhost:5173`), com uma caixa sintética no emulador. Foram verificadas 20 combinações de idioma (pt/en), tema (claro/escuro) e largura (360, 390, 768, 1024 e 1440 px), sem rolagem horizontal. Testei as três contagens (2, 3 e 2), a abertura por Enter, o foco em Cancelar e o retorno ao botão por Escape. O servidor deixou de responder na checagem adicional de confirmação definitiva; por isso, este teste de navegador não comprova a remoção no Firestore.

Checks no host: lint, typecheck, build e paridade MCP/WebMCP passaram. Na suíte de hosting, 332 testes passaram e 20 foram ignorados.
