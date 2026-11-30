# @nossa-mudanca/planner-core

Lógica pura do planejamento da mudança (sem React, Firebase ou three). Usada pelo front
(`hosting/`) e pelo MCP (`functions/`). Contrato dos dados em
[docs/data-model.md](../../docs/data-model.md#planejamento-apartamento-e-caminhão).

## Apartamento

- `schemas.ts`: schemas Zod e tipos `Room`, `Point`, `Furniture`, `FlooringMaterial` e `ApartmentPlan`.
  Medidas em metros; móvel com centro `x,z` (z = y da planta), `rotation` em graus e `elevation`
  opcional (altura da base).
- `apartment/geometry.ts`: `outlineOf`, `areaOf`, `roomArea`, `intersectionArea`, `clipByConvex`,
  `pointInPolygon`, `roomAt`, `boundsOf`, `planBounds`.
- `apartment/furniture.ts`: `footprint`, `rotatedFootprint`, `furnitureBounds`, `furnitureWarnings`
  (fora da planta, atravessando o cômodo, sobreposição considerando altura).

## Importação

- `importApartmentJson(json)`: lê exclusivamente uma planta `ApartmentPlan` em string ou objeto.
  Devolve `{ ok: true, plan, warnings }` ou `{ ok: false, errors }` com caminhos como `rooms[0].width`.
- `homeBundleSchema`: valida um pacote JSON `nossa-mudanca/home` v1 com planta e modelos.
- `detectHomeImport`, `collectHomeImport`, `applyHomeImport`: reconhecem pacote, planta e modelo,
  agrupam os arquivos, detectam conflitos e persistem modelos antes da planta.

## Caminhão

- `truck/truckLoad.ts`: `TruckItem`, `Placement`, `Truck`, `DEFAULT_TRUCK` (4,40 × 2,20 × 2,50 m),
  `packTruck(items, truck?, gap?)`, `weightOf`, `BUBBLE`, `MAX_BOX_STACK`. Se algo sobra, uma segunda
  passada repete o cálculo com as sobras na frente e fica com a carga de maior volume.
- `truck/items.ts`: `buildTruckItems({ boxes, furniture, defaultBoxCm, overrides, excluded, extra })` junta
  as duas fontes: caixas do app (`boxToTruckItem`, cm → m, `DEFAULT_BOX_CM` quando faltar medida) e móveis
  com `goesInTruck` (`furnitureToTruckItem`). Eletrodomésticos de piso (≥ `APPLIANCE_MIN_HEIGHT`) aceitam
  só caixas em cima, até `APPLIANCE_BOX_STACK`. Caixas da planta (`kind: 'box'`) não vão pelo plano para não
  contar duas vezes.

## Scripts

`pnpm build` (tsc → dist), `pnpm typecheck`, `pnpm lint` (eslint strictTypeChecked + prettier), `pnpm test`.
