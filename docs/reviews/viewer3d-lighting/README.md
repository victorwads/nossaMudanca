# Novo lar 3D — Iluminação

A cena é o foco. Antes, Dia/Noite exigia abrir um segundo menu e o ícone de Qualidade parecia um sol. Agora Dia e Noite têm rótulos e ícones fixos, acionamento direto e seleção indicada por contorno, fundo e `aria-pressed`. O controle reaproveita os botões e tokens do viewer no Design System; a Qualidade usa um ícone de ajustes.

Em telas estreitas, Qualidade, Iluminação e Tela cheia dividem a mesma linha; os extras de tela cheia aparecem abaixo, sem separar Qualidade de Iluminação. A 360 px, a barra passou de 161 para 111 px no viewer embutido e de 211 para 161 px em tela cheia. A 1440 px, permanece com 61 px.

| Cenário | Antes | Depois |
| --- | --- | --- |
| 360 px · claro · Rápido | [Antes](before-360-light.jpg) | [Depois](after-360-light.jpg) |
| 360 px · escuro · Rápido · tela cheia | [Antes](before-360-dark-fullscreen.jpg) | [Depois](after-360-dark-fullscreen.jpg) |
| 1440 px · claro · Realista | [Antes](before-1440-light.jpg) | [Depois](after-1440-light.jpg) |
| 1440 px · escuro · Realista | [Antes](before-1440-dark.jpg) | [Depois](after-1440-dark.jpg) |
| 1440 px · inglês · Ray tracing · tela cheia | — | [Depois](after-raytracing-1440-en.jpg) |

QA no Chromium com o Docker web existente, usando a planta local de teste: 360, 390, 768, 1024 e 1440 px × pt/en × Rápido/Realista/Ray tracing × embutido/tela cheia. Nas 60 combinações, Dia/Noite alternou por teclado com foco visível e alvos de pelo menos 44 × 44 px. Não houve rolagem horizontal na barra; Qualidade e Iluminação ficaram na mesma linha.

Na cena noturna, o fundo escuro e o interior quente deixam a mudança perceptível nas três qualidades. No modo Rápido aparecem focos muito claros e uma auréola esverdeada no terreno; em Ray tracing aparecem sombras mais definidas e granulação durante a amostragem. Registrado para a revisão do motor; nenhuma alteração de renderização nesta entrega.
