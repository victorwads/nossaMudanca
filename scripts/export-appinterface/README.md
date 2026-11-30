# Exportação local do appinterface

Ferramenta privada de migração. O formato bruto é lido somente por este CLI; não é um formato de importação do Nossa Mudança.

Com os dois checkouts lado a lado e suas dependências instaladas, rode `pnpm export:appinterface [default|pdf|furnished]` na raiz. A saída, em `../exports-appinterface/`, contém `novo-lar.nossa-mudanca.json`, `plan.json`, `models/*.json`, `furniture.json` (conferência) e instruções de uso. `models/` é gerado e os JSONs de variantes anteriores são removidos ao exportar.

Para testar o conversor local, rode `pnpm test:export-appinterface`.
