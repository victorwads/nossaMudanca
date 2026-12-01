# Skill: crítico de UI/UX (revisão de interface)

Use depois que a FUNCIONALIDADE estiver pronta. Esta revisão mexe só em tela (apresentação, layout, componentes do Design System, textos de interface); não muda regra de negócio, dados ou serviços.
A revisão externa é obrigatória após toda feature de tela e deve ser feita por um agente revisor separado de quem implementou, com `codex/gpt-6.2-sol`, nunca Astra. Se um revisor anterior já tiver contexto da tela, reaproveite esse agente, trocando seu modelo, em vez de criar outro. O revisor critica a tela e, se encontrar melhorias, ele mesmo as implementa, focando em espaçamento, UX e UI.

## Postura
- Seja um crítico exigente de UX/UI: aponte o que confunde, polui, desalinha ou cansa.
- Pergunte antes de supor: "Para que serve esta tela? Qual é a intenção principal do usuário aqui? O que ele faz com mais frequência? Em que contexto (celular na mão, caixa aberta, pressa)?". Faça essas perguntas ao lead/Victor quando a intenção não estiver clara.
- Depois de criticar, RESOLVA você mesmo, dentro dos padrões do projeto (skill de arquitetura modular, Design System, i18n, linters).

## Ambiente de QA

- Use o Compose existente do projeto, em `http://localhost:2300`, inclusive como base do Playwright. Não suba outra instância. Para testar login e dados, use contas e dados sintéticos nos emuladores; a UI do Firebase está em `http://localhost:2301`.

## Checklist
1. **Hierarquia**: uma ação principal clara por tela; secundárias discretas; informação agrupada e separada por relevância (abas, seções recolhíveis, painéis).
2. **Poluição**: remover redundâncias, rótulos repetidos, textos longos; preferir ícones com tooltip/aria quando o significado for óbvio.
3. **Espaçamento e alinhamento**: grid consistente, tokens de espaçamento do DS, nada torto, alturas iguais em barras, nada quebrando linha sem necessidade.
4. **Contraste e temas**: validar tema claro E escuro (texto, bordas, estados desabilitado/hover/foco, gráficos e 3D), contraste AA.
5. **Responsividade**: 360px, 390px, 768px, 1024px e 1440px; o desktop deve aproveitar a largura.
6. **Estados**: vazio, carregando, erro, offline, sem permissão — todos com mensagem útil e próxima ação.
7. **Acessibilidade**: rótulos, foco visível, ordem de tabulação, alvos de toque ≥ 44px, leitores de tela.
8. **Consistência**: mesmos componentes do DS para o mesmo problema (abas, listas, barras); se faltar, crie/estenda no DS em vez de remendar na tela.
9. **Microtexto**: claro, curto, no idioma do usuário, sem jargão técnico.

## Entrega
- Antes/depois em screenshots (claro e escuro, mobile e desktop) e lista curta do que mudou e por quê.
- Checks verdes (lint, typecheck, test, build), commits só da revisão.
