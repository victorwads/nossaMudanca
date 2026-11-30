# Revisão de `/design-system`

A tarefa de quem desenvolve é localizar um export e verificar como importá-lo e usá-lo, não percorrer uma tela do aplicativo.

- Antes: uma página contínua por grupo, sem nomes de export, busca ou imports; a navegação do exemplo podia ocupar o rodapé da própria página.
- Depois: 83 componentes em 17 grupos, busca por export, módulo e prop, permalink e import copiável por componente. Índice lateral no desktop e seletor nativo agrupado no celular.
- Só o exemplo selecionado é montado. Câmera, impressão e 3D exigem ação explícita. Trocar de exemplo desmonta o anterior.

| Tela | Antes | Depois |
| --- | --- | --- |
| desktop · light | [Antes](before-desktop-light.png) | [Depois](after-desktop-light.png) |
| desktop · dark | [Antes](before-desktop-dark.png) | [Depois](after-desktop-dark.png) |
| mobile · light | [Antes](before-mobile-light.png) | [Depois](after-mobile-light.png) |
| mobile · dark | [Antes](before-mobile-dark.png) | [Depois](after-mobile-dark.png) |

Validação no Docker existente: 360, 390, 768, 1024 e 1440 px; todos os 83 exports selecionados a 360 px sem transbordamento horizontal da página. Busca composta, estado vazio, link direto após recarregar, ausência de canvas/vídeo/folha de impressão antes da ação e desmontagem da folha verificados no navegador.
