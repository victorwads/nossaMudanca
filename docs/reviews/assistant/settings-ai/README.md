# Revisão externa · Configurações de IA

A intenção das abas é separar preferências da conta do trabalho que acontece neste aparelho. Antes, o interruptor geral e dois avisos do Nano apareciam acima das filas; no celular, o estado e a primeira ação ficavam fora da área visível. No desktop, todos os controles eram empilhados numa coluna larga. A revisão preserva as rotas, o ViewModel e a lógica das filas.

| Aba | Celular · 360 px · escuro | Desktop · 1440 px · claro |
| --- | --- | --- |
| Geral | [Antes](before-general-360-dark-pt.png) · [Depois](after-general-360-dark-pt.png) | [Antes](before-general-1440-light-pt.png) · [Depois](after-general-1440-light-pt.png) |
| Pesquisa | [Antes](before-search-360-dark-pt.png) · [Depois](after-search-360-dark-pt.png) | [Antes](before-search-1440-light-pt.png) · [Depois](after-search-1440-light-pt.png) |
| Imagens | [Antes](before-images-360-dark-pt.png) · [Depois](after-images-360-dark-pt.png) | [Antes](before-images-1440-light-pt.png) · [Depois](after-images-1440-light-pt.png) |
| Áudios | [Antes](before-audio-360-dark-pt.png) · [Depois](after-audio-360-dark-pt.png) | [Antes](before-audio-1440-light-pt.png) · [Depois](after-audio-1440-light-pt.png) |

## O que mudou

- As quatro abas usam uma variante segmentada do Design System, sem exigir deslize lateral em 360 px. O interruptor da conta fica em **Geral**, e um aviso nas outras abas oferece um caminho de volta quando a IA está desligada.
- **Pesquisa** separa a configuração do modelo da indexação. Mostra o que falta para começar e não exibe barra vazia com total desconhecido.
- **Imagens** e **Áudios** começam pela fila. O Gemini Nano reúne o estado e a ajuda de instalação no mesmo cartão. No desktop, fila e configuração ficam lado a lado; no celular, a fila vem primeiro.
- Cada envio à nuvem tem um consentimento separado, desligado por padrão. Os diálogos explicam que o destino é o Google Vertex AI, que a preferência vale para a conta em todos os aparelhos e que revogar bloqueia novos envios, sem desfazer os anteriores. **Imagens:** envia uma cópia redimensionada e sem metadados; não altera o original. **Áudios:** pode enviar os trechos que não puderem ser transcritos no aparelho.

## Evidências e checks

- [Confirmação de fotos (en)](consent-images-en.png) · [Confirmação de áudio (en)](consent-audio-en.png).
- Fotos: [processamento](processing-images-pt.png) · [falha por foto](failed-images-pt.png). Áudios: [processamento](processing-audio-pt.png) · [falha por áudio](failed-audio-pt.png) · [sem rede](offline-audio-pt.png).

Chrome no Docker existente (`localhost:5173`): 80 combinações das quatro abas em pt/en, nos temas claro/escuro, a 360, 390, 768, 1024 e 1440 px, sem rolagem horizontal. Abas com foco visível e alvos de ao menos 44 × 44 px; contraste do texto ativo de 5,18:1 no claro e 5,96:1 no escuro. Teclado: seleção por Enter, histórico com Voltar, ativação do interruptor por Espaço, foco em Cancelar no diálogo e Escape devolvendo o foco ao interruptor.

Foram verificados Nano indisponível, IA desligada, cancelamento do download da busca, filas vazias, pausa/retomada, permissões independentes com persistência e revogação, falhas e retentativa. As falhas vieram de registros sintéticos com mídia ausente no emulador; o retorno 404 foi retardado no navegador para capturar o estado em andamento. Nenhuma mídia foi enviada ao Vertex AI; não foi testada inferência real nem um leitor de tela físico.

Checks: lint, typecheck, build e paridade MCP/WebMCP passaram; 297 testes passaram e 15 foram ignorados.
