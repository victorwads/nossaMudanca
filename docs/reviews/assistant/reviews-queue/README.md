# Revisão externa · Fila de revisão de itens

Antes, o texto da fila misturava a dependência de mídia com o que a IA pode mudar, não mostrava o provedor usado e as cinco abas ficavam espremidas a 360 px. Agora, como em Imagens e Áudios, o estado e as ações ficam no cartão da fila, separados do provedor e da permissão de nuvem.

| Perfil | Antes | Depois |
| --- | --- | --- |
| Celular · 360 px · escuro · pt | [Antes](before-360-dark-pt.png) | [Depois](after-360-dark-pt.png) |
| Desktop · 1440 px · claro · en | [Antes](before-1440-light-en.png) | [Depois](after-1440-light-en.png) |
| Consentimento · pt | [Antes](before-consent-pt.png) | [Depois](after-consent-pt.png) |
| Consentimento · en | [Antes](before-consent-en.png) | [Depois](after-consent-en.png) |

- A revisão pode adicionar ou corrigir itens, mas não exclui itens nem altera as mídias. Só recebe caixas com descrições, textos das fotos e transcrições prontas. Sem caixas prontas, os atalhos levam a Imagens e Áudios para conferir as pendências.
- Os opt-ins continuam separados e desligados por padrão. O cartão mostra a preferência de provedor do chat; o diálogo nomeado explica que somente o texto pode ser enviado, o que ele contém e como revogar a autorização. Nenhuma foto ou gravação é enviada pela revisão.
- Falhas têm contagem legível, detalhes por caixa e a retentativa não aparece durante processamento. O indicador de Revisões usa uma prancheta com marca de verificação e anuncia fila e contagem; com quatro anéis, o cabeçalho estreito empilha ícones e rótulos, mantendo 44 px de alvo e contagens visíveis no toque.

## Validação

Chrome em `localhost:5173`, usando o Docker existente e contas sintéticas no emulador: 20 combinações de pt/en, claro/escuro e 360, 390, 768, 1024 e 1440 px. Sem rolagem horizontal. Verifiquei os opt-ins desligados, cancelamento com Esc, autorização de texto sem ligar a fila e ativação da fila sem permitir a nuvem.

Mais 60 combinações com componentes reais e dados simulados: [sem caixa pronta](state-waiting-360-dark-pt.png), [processando](state-processing-360-dark-pt.png) e [falha com retentativa](state-failed-1440-light-en.png); também verifiquei o nome acessível do quarto indicador e a abertura da aba por toque. Não houve chamada real a um modelo para gerar ou corrigir itens.

Lint, typecheck, build e paridade MCP/WebMCP passaram. Na suíte de hosting, 340 testes passaram e 20 foram ignorados.
