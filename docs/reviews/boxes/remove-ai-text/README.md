# Revisão externa · Remoção de textos de mídia

O X anterior tinha alvo de 40 px, ficava mais perto ou mais longe conforme o comprimento do título e abria uma confirmação nativa. Agora fica alinhado ao fim da linha, com alvo de 44 × 44 px e foco visível. A confirmação do Design System nomeia o campo afetado, informa que a mídia volta à sua fila e diz explicitamente que o arquivo original não será excluído. Nas fotos, também diz qual dos dois textos permanece intacto.

Os estados de mídia e de revisão dos itens continuam separados. A indicação MCP dos resultados legados também foi preservada. Não mudamos a escrita nem as filas.

| Superfície | Antes · app | Depois · componentes isolados | Confirmação · componentes isolados |
| --- | --- | --- | --- |
| Foto da caixa | [360 px escuro](before-photo-360-dark.png) · [1440 px claro](before-photo-1440-light.png) | [360 px escuro](after-fixture-photo-360-dark.png) · [1440 px claro](after-fixture-photo-1440-light.png) | [360 px escuro](after-fixture-photo-confirm-360-dark.png) · [1440 px claro](after-fixture-photo-confirm-1440-light.png) |
| Foto do item | [360 px escuro](before-item-360-dark.png) · [1440 px claro](before-item-1440-light.png) | [360 px escuro](after-fixture-item-360-dark.png) · [1440 px claro](after-fixture-item-1440-light.png) | [360 px escuro](after-fixture-item-confirm-360-dark.png) · [1440 px claro](after-fixture-item-confirm-1440-light.png) |
| Áudio da caixa | [360 px escuro](before-audio-360-dark.png) · [1440 px claro](before-audio-1440-light.png) | [360 px escuro](after-fixture-audio-360-dark.png) · [1440 px claro](after-fixture-audio-1440-light.png) | [360 px escuro](after-fixture-audio-confirm-360-dark.png) · [1440 px claro](after-fixture-audio-confirm-1440-light.png) |

## Validação e limites

As capturas **antes** são do Chrome em `localhost:5173` com mídia sintética, sobre a interface de `7271d3c`. Após a alteração, o serviço `web` e os emuladores deixaram de responder. As capturas **depois** foram então feitas no Chrome com os componentes reais empacotados em uma página de teste, sem outro servidor. A matriz de 60 combinações (foto, item, áudio; pt/en; claro/escuro; 360, 390, 768, 1024 e 1440 px) passou sem rolagem horizontal. Testei Enter, foco inicial em Cancelar, Escape com retorno ao X e o acionamento do callback após confirmação. Essa etapa não verificou a escrita no Firestore nem o retorno à fila na aplicação integrada.

No host: typecheck, testes (327 passaram, 19 ignorados), build e paridade MCP/WebMCP passaram. ESLint e Prettier passaram para os arquivos da revisão, assim como os testes das regras de lint. O lint global apontou quatro encadeamentos opcionais desnecessários no Viewer3D, alterado em paralelo.
