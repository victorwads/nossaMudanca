# Revisão externa · Armazenamento local

A tarefa principal é saber quanto ocupam as cópias de mídia e liberar espaço sem apagar a mudança. Antes, o cache ficava abaixo de três painéis e dividia o mesmo cartão com a limpeza de dados offline, uma ação que pode descartar alterações não sincronizadas.

| Capturas | Antes | Depois |
| --- | --- | --- |
| Celular · 360 px · escuro · pt | [Antes](before-360-dark-pt.png) | [Depois](after-360-dark-pt.png) |
| Desktop · 1440 px · claro · en | [Antes](before-1440-light-en.png) | [Depois](after-1440-light-en.png) |

O cache vem primeiro, com valores separados para fotos e áudios. O uso total estimado pelo navegador aparece em um painel expansível e os dados offline ficam em um cartão separado. A confirmação distingue cópias locais, arquivos na mudança e envios pendentes; indica quando as cópias podem ser baixadas novamente.

Validação no Chrome, no Docker existente: 20 combinações de pt/en, claro/escuro e 360, 390, 768, 1024 e 1440 px. Cópias sintéticas no perfil de teste: cancelamento por teclado preservou as medidas; a limpeza atualizou os valores para zero ([sucesso](cleared-pt.png)); uma falha de exclusão simulada no Cache Storage exibiu [erro acionável](clear-error-en.png).
