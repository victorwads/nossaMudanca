# @nossa-mudanca/planner-core

Lógica pura do planejamento da mudança (sem React, Firebase ou three), portada e generalizada do
appinterface (Encaixe). Usada pelo front (`hosting/`) e pelo MCP (`functions/`). Contrato dos dados em
[docs/data-model.md](../../docs/data-model.md#planejamento-apartamento-e-caminhão).

## Apartamento

- `schemas.ts`: schemas zod e tipos `Room`, `Point`, `Furniture`, `FlooringMaterial`, `ApartmentPlan`,
  `AppInterfaceProject`. Medidas em metros; móvel com centro `x,z` (z = y da planta), `rotation` em graus,
  `elevation` opcional (altura da base).
- `apartment/geometry.ts`: `outlineOf`, `areaOf`, `roomArea`, `intersectionArea`, `clipByConvex`,
  `pointInPolygon`, `roomAt`, `boundsOf`, `planBounds`.
- `apartment/furniture.ts`: `footprint`, `rotatedFootprint`, `furnitureBounds`, `furnitureWarnings`
  (fora da planta, atravessando o cômodo, sobreposição considerando altura).

## Importação

- `importApartmentJson(json)`: aceita string ou objeto; detecta ApartmentPlan ou projeto do appinterface e
  nunca lança. Devolve `{ ok: true, plan, warnings }` ou `{ ok: false, errors }` com linhas como
  `rooms[0].width: …`.
- `importAppInterfaceProject`, `convertAppInterfaceProject`, `parseApartmentPlan`, `formatIssues`.
- `furnitureFromCatalog(rooms, catalog, poses)`: cada conjunto do appinterface vira um volume; as poses
  salvas (`furniturePoses`) movem/giram o conjunto e o `roomId` passa a ser o cômodo onde ele ficou.
- `createTemplateHigh()` / `createTemplate('template-high')`: planta HIGH (3 quartos) com 80 móveis.
- O arquivo pronto para upload fica em [docs/samples/apartamento-high.json](../../docs/samples/apartamento-high.json)
  (um teste confere que é válido e igual ao template).

### Atualizar os dados do appinterface

`src/data/appinterfaceHigh.ts` é gerado (não edite à mão). Com o appinterface ao lado do repositório e
suas dependências instaladas:

```sh
pnpm --filter @nossa-mudanca/planner-core extract   # lê ../appinterface (somente leitura)
pnpm --filter @nossa-mudanca/planner-core sample    # regrava docs/samples/apartamento-high.json
```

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
