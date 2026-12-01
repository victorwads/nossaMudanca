# Revisão: conversas do Assistente

A tarefa principal é retomar uma conversa desta mudança. A busca fica acima dos resultados; “Nova conversa” fica no rodapé, disponível mesmo quando a lista rola. Em telas estreitas, o painel abre a partir de baixo; a partir de 600 px, abre à direita.

| Capturas | Antes | Depois |
| --- | --- | --- |
| Celular · claro | [360 px](before-360-light-pt.png) | [360 px](after-360-light-pt.png) |
| Celular · escuro | [360 px](before-360-dark-pt.png) | [360 px](after-360-dark-pt.png) |
| Desktop · claro | [1440 px](before-1440-light-pt.png) | [1440 px](after-1440-light-pt.png) |
| Desktop · escuro | [1440 px](before-1440-dark-pt.png) | [1440 px](after-1440-dark-pt.png) |

## O que mudou

- O botão de criação, o lápis e a lixeira deixaram de mostrar o mesmo ícone de ferramenta. Os controles de cada linha têm nomes acessíveis que identificam a conversa e alvos de pelo menos 44 × 44 px.
- A data inclui a hora local para distinguir conversas do mesmo dia. A linha ativa tem marca lateral, fundo e `aria-current`.
- Renomear e excluir abrem confirmações nomeadas sem desmontar a lista. O foco inicial vai para o título editável ou para “Cancelar”, nunca para a ação destrutiva. Esc fecha apenas o diálogo superior.

## Validação

Chrome no Docker web existente, com conta anônima e conversas sintéticas no emulador. Foram verificadas as 20 combinações de largura (360, 390, 768, 1024 e 1440 px), idioma (pt/en) e tema (claro/escuro), sem overflow horizontal. [Celular em inglês](after-360-dark-en.png) · [Desktop em inglês](after-1440-dark-en.png).

Busca por `sofa` encontra “sofá”. Foram exercitados: nenhum resultado, criação, reabertura com subtítulo atualizado no cabeçalho, marcação da conversa ativa, renomeação, cancelamento e exclusão. Teclado: Tab, Shift+Tab, Enter e Escape. Contraste texto secundário/fundo: 5,59:1 (claro) e 7,13:1 (escuro); texto do botão primário: 6,02:1 e 8,14:1. Não foi realizado teste com leitor de tela físico.

O [vazio](empty.png) foi capturado com a lista real. Para reproduzir [carregamento](loading.png), [erro de leitura](error.png) e [cache vazio/offline](offline.png) de forma determinística, apenas o callback da assinatura foi substituído no navegador de teste. “Tentar novamente” estabeleceu a assinatura real e recuperou a lista. Nenhuma regra ou dado de produção foi alterado.
