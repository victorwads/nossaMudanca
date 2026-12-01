# Revisão: barra de controles do viewer 3D

## O que mudou

- No mobile, Qualidade podia encolher até ficar ilegível quando Dia/Noite, Luzes e Tela cheia disputavam a mesma linha. A barra agora quebra por grupo: ambiente/paredes, qualidade/resolução e iluminação/tela cheia. No desktop, os grupos cabem em uma linha.
- Resolução continua visível como ícone + percentual, sem exigir tela cheia. Qualidade usa rótulos mais curtos para distinguir os dois modos de ray tracing.
- Luzes internas fica perto de Dia/Noite, mas num botão separado para deixar claro que é um estado independente. O nome acessível é estável, com o estado indicado por `aria-pressed`.
- Seletores mostram o foco no contorno completo e os controles mantêm área de interação de pelo menos 44 × 44 px.

## Evidências

As capturas `antes-*` e `depois-*` cobrem 360 e 1440 px em pt/en, claro/escuro. O viewport e o tema foram simulados no Chromium; a validação de layout também incluiu 390, 768 e 1024 px. Nas capturas, foi selecionado o modo de ray tracing voltado a desempenho e o modo de paredes com teto.

A rota `/home/3d` do Docker existente retornou HTTP 200, mas a inicialização do app falhou na importação de `EmbeddingsProvider` no módulo do assistente. As capturas e verificações de interação isolaram o `ViewerControls` real, com CSS, tokens e traduções servidos pelo mesmo Vite e estado controlado em fixture de navegador. Portanto, não são screenshots do app integrado nem validam o motor 3D.

No Chromium, as cinco larguras verificadas não apresentaram overflow horizontal, e os rótulos selecionados couberam nos dois idiomas. A sequência de Tab segue a ordem visual; foram verificados foco, alternância de Luzes pelo teclado, mudanças de Qualidade e Resolução e exibição dos extras no estado de tela cheia.

No host: Prettier, ESLint e Vitest (25 testes) passaram. TypeScript e build foram bloqueados por erro de tipo no teste `mediaFailures.test.ts:39`, fora do visualizador.
