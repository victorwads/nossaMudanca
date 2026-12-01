# Revisão da fila de fotos

Em Configurações → IA, a primeira pergunta é “o que falta processar?”, não “quero enviar fotos ao Google?”. Por isso o estado e as ações da fila vêm antes da permissão opcional. Esta é a única tela que monta a fila: as páginas de caixas e itens mostram fotos e resultados, não controles de processamento.

| Aparência | Antes | Depois |
| --- | --- | --- |
| Celular · claro | [360 px](before-360-light-pt.png) | [360 px](after-360-light-pt.png) |
| Celular · escuro | [360 px](before-360-dark-pt.png) | [360 px](after-360-dark-pt.png) |
| Desktop · claro | [1440 px](before-1440-light-pt.png) | [1440 px](after-1440-light-pt.png) |
| Desktop · escuro | [1440 px](before-1440-dark-pt.png) | [1440 px](after-1440-dark-pt.png) |

- **Consentimento:** o interruptor começa desligado. Antes de ligar, a [confirmação em português](consent-pt.png) ou [inglês](consent-en.png) informa que a imagem de caixas e itens pode ser enviada ao Google Vertex AI, inclusive fotos pendentes e futuras. A permissão vale para a conta e pode ser revogada aqui. O foco inicial é “Cancelar”; Esc retorna ao interruptor sem autorizar. Desligar não pede confirmação.
- **Estados:** o Nano indisponível não vira convite obrigatório à nuvem. A barra só aparece com total conhecido. Durante o [processamento](processing-en.png), o estado fica junto da contagem. Nas [falhas](failures-en.png), a lista expansível identifica caixa, foto e motivo sem truncar a mensagem; o resumo distingue novas tentativas automáticas das esgotadas. “Tentar agora” e “Pausar” ficam junto da fila.
- **Acessibilidade:** título navegável, estado anunciado, interruptor com descrição associada e alvo de 48 × 44 px. Os botões da fila e do diálogo têm pelo menos 44 px de altura.

## Como foi validado

Chrome em `localhost:5173/settings/ai`, com Docker existente, conta e mudança de teste nos emuladores. Nas 20 combinações de pt/en, claro/escuro e 360, 390, 768, 1024 e 1440 px, a página e o cartão ficaram sem rolagem horizontal. [Celular em inglês](after-360-dark-en.png) · [Desktop em inglês](after-1440-dark-en.png).

Contraste calculado pelos tokens do DS (claro / escuro): texto secundário e trilho desligado sobre o cartão, 5,59:1 / 7,13:1; aviso de falhas, 7,06:1 / 8,77:1.

Fluxos exercitados: cancelar com Esc ou Enter, autorizar, recarregar mantendo a preferência, desligar, bloquear com provedor exclusivo do aparelho, fila vazia, pausar e retomar. Para o caso de erro foram preparados dois registros sintéticos com motivos diferentes, um já sem tentativas. O botão de repetição acionou a fila real: a resposta 404 do Storage foi retardada no navegador para capturar o processamento, e ambas as fotos passaram a indicar a falha de download. Nenhuma imagem foi enviada ao Vertex AI. Esta revisão não certifica inferência do modelo nem substitui teste com leitor de tela físico.
