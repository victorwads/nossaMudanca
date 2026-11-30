# Assistente: atividade de ferramentas

A pergunta e a resposta são o conteúdo principal. Duas leituras consecutivas antes ocupavam 176 px com a moldura e quatro controles de expansão. Agora ocupam 88 px: uma linha de 44 px por chamada, sem cartão. O nome técnico aparece apenas ao abrir a linha; argumentos e resultado ficam juntos. Uma alteração pendente já abre com os argumentos à vista, e os botões de decisão continuam visíveis mesmo se o detalhe for fechado.

A referência do Golden Unicorn (`assistantHistoryToolMetadata` e `getToolUserInfo`) separa o nome técnico da descrição para pessoas. Aqui o catálogo compartilhado fornece essa descrição em pt/en e o nome do ícone Lucide. O histórico que ainda menciona `move_get_overview` também exibe “Lendo a mudança”.

No restante da tela, “Nova conversa” foi para o cabeçalho; a introdução ficou mais curta e o envio usa o mesmo vocabulário visual, com alvo de 44 px.

## Evidências

| Tela | Antes | Depois |
| --- | --- | --- |
| 360 px, claro | [Antes](before-360-light.png) | [Depois](after-360-light.png) |
| 360 px, escuro | [Antes](before-360-dark.png) | [Depois](after-360-dark.png) |
| 1440 px, claro | [Antes](before-1440-light.png) | [Depois](after-1440-light.png) |
| 1440 px, escuro | [Antes](before-1440-dark.png) | [Depois](after-1440-dark.png) |

[Detalhe aberto por teclado](after-open-dark.png) · [Conversa vazia](after-empty-360-dark.png) · [Execução, falha e confirmação](after-states-360-dark.png).

Capturas no Chrome, usando o Docker web existente em `localhost:5173/assistant`. O teste visual fixa o estado de sessão e o histórico fictício **no navegador**, sem login, geração por IA ou alteração de dados. Sem rolagem horizontal em 360, 390, 768, 1024 e 1440 px nos dois temas. O spinner respeita movimento reduzido.

Menu lateral: os cinco rótulos em [português](after-open-dark.png) e [inglês](after-open-en-dark.png) cabem sem cortes em 1024 px. Validado nos dois temas em 360, 390, 768, 769, 1023, 1024, 1280 e 1440 px, sem rolagem horizontal.
