# Revisão do caminhão

No Docker em `localhost:5173`, a tela anterior disputava atenção entre baú, cena e listas. Agora `/truck` abre a cena; medidas e carga têm URLs próprias. O primeiro item da ordem abre sua posição no 3D. A ordem é recolhível para que uma lista grande não prenda o usuário antes dos demais grupos no celular.

A configuração dispensa presets. Cada cartão informa a unidade uma vez; cada trio de campos fica na mesma linha, inclusive a 360 px. Avisos ocupam uma faixa só, descartável enquanto a pessoa permanece no caminhão. O resumo prioriza ocupação, volume carregado, peso estimado e itens carregados.

| Comparação | 360 px · claro / escuro | 1440 px · claro / escuro |
| --- | --- | --- |
| Antes | [Claro](before-360-light.png) · [Escuro](before-360-dark.png) | [Claro](before-1440-light.png) · [Escuro](before-1440-dark.png) |
| 3D | [Claro](after-3d-360-light.png) · [Escuro](after-3d-360-dark.png) | [Claro](after-3d-1440-light.png) · [Escuro](after-3d-1440-dark.png) |
| Configuração | [Claro](after-configuration-360-light.png) · [Escuro](after-configuration-360-dark.png) | [Claro](after-configuration-1440-light.png) · [Escuro](after-configuration-1440-dark.png) |
| Carga | [Claro](after-cargo-360-light.png) · [Escuro](after-cargo-360-dark.png) | [Claro](after-cargo-1440-light.png) · [Escuro](after-cargo-1440-dark.png) |

Validação: campos sem rolagem horizontal a 360, 390, 768, 1024 e 1440 px; cartões lado a lado a 1024 e 1440. Confirmados descarte do aviso, reexibição ao retornar à tela, seleção de uma linha da carga no 3D e qualidade inicial Rápido a 360 px / Realista a 1440 px.
