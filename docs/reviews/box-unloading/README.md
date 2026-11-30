# Revisão de UI: descarga de caixas

Revisão com GPT-6.2 Astra seguindo a skill `ui-ux-critic`, no Docker existente em `localhost:5173`, com uma mudança fictícia no emulador.

- A lista chamava cinco caixas e um sofá de “6 móveis”. A aba **Objetos**, a contagem e a busca agora nomeiam o conteúdo misto; **Adicionar móvel** continua sendo uma ação específica.
- Os botões de direção do 3D mostravam setas, mas não encaminhavam os nomes acessíveis ao DOM. O painel usa o contrato `accessibleLabel` do Design System. A movimentação da caixa selecionada foi verificada usando a seta rotulada.
- A configuração de descarga fica recolhida para não disputar espaço com a planta. O seletor de destino identifica o cômodo efetivo mesmo quando segue o padrão.

A lista foi verificada em 360, 390, 768, 1024 e 1440 px, nos dois temas, sem rolagem horizontal da página. As imagens `before-*` e `after-*` são da lista, antes e depois da revisão de microtexto. `detail-destination`, `floor-plan` e `viewer-3d` mostram as outras telas do fluxo.

Verificação funcional: cinco CX recebidas (uma coluna com bases a 0, 0,30 e 0,60 m), CI e CR excluídas. Alterar o destino no detalhe limpou a posição automática. Após reabrir o Novo lar, a caixa estava na nova sala. A tecla R no 2D e a seta no 3D gravaram `auto: false` no emulador.
