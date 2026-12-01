# Revisão externa · Indicadores de progresso no cabeçalho

Antes, três links de 32 px disputavam espaço com o nome da mudança e com a conta. A 360 px, o nome se reduzia ao ícone da casa. Era possível distinguir as filas pelo desenho dentro do anel, mas o valor só aparecia no hover ou foco.

| Perfil | Antes | Depois |
| --- | --- | --- |
| 360 px · escuro · pt · toque | [Antes](before-360-dark-pt.png) | [Depois](after-360-dark-pt.png) |
| 1440 px · claro · en | [Antes](before-1440-light-en.png) | [Depois](after-1440-light-en.png) |
| Tooltip · desktop | [Antes](before-hover-1440-light-en.png) | [Depois](after-hover-1440-light-en.png) |

- Anéis de 32 px, com traço mais espesso e trilho pontilhado; lupa, foto e onda sonora distinguem as filas sem depender da cor. O contraste do anel preenchido é de pelo menos 5,30:1 e o do trilho, de 3,20:1 nas combinações avaliadas.
- No cabeçalho estreito, uma segunda linha só existe quando há pendências. Nome e contagem ficam visíveis no toque; um toque abre a aba correspondente sem precisar revelar um tooltip primeiro.
- Os três links têm alvos de pelo menos 44 × 44 px e nome acessível com fila e contagem. O tooltip aparece no hover ou no foco do teclado e fecha com Esc. Os ícones e a cópia visual da contagem não são anunciados duas vezes.

## Validação

Chrome com fixture dos componentes reais antes/depois, sem criar dados no emulador nem iniciar outro servidor. Matriz de 40 combinações de idioma (pt/en), tema (claro/escuro), entrada (mouse/toque) e largura (360, 390, 768, 1024 e 1440 px), sem rolagem horizontal. Validei 0, 1, 2 e 3 indicadores, tooltip, Escape, foco, e os três destinos pelo toque e por Enter. A fixture não mede a execução real das filas; a regra de exibição e o processamento não foram alterados.

Lint, typecheck, testes, build e paridade MCP/WebMCP passaram: 338 testes passaram e 20 foram ignorados.
