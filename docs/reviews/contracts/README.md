# Contratos públicos v2 (arquivos, /docs e ferramentas)

## Problemas encontrados
- Três vocabulários para a mesma medida: `w/d/h` (Firestore), `dimensionsCm` (busca) e `dimensions` (arquivos v2); `rotation` sem unidade; `defaultDims` com letras soltas.
- Saídas de `home_get_plan` vazavam `source`, `updatedAt`, `updatedBy`, `hasOutline` e `publishedArea` (m²) sem unidade; materiais expunham `ior`/`thickness` e mapas `map/normalMap/roughnessMap`.
- `/docs` e `docs/data-model.md` ainda descreviam o JSON v1 (pacote `version: 1`, `w/d/h`, `bbq`, `defaultDims`).
- `home_create_model`/`update_model` e as saídas de modelos devolviam o formato interno.

## Decisões
- Formato interno do Firestore não muda; a conversão fica em `planner-core/import/portable.ts` e `encodeMaterial` (`packages/materials`).
- Entrada das ferramentas aceita novo e legado (`dimensions`|`w/d/h`, `rotationDegrees`|`rotation`, `defaultDimensions`|`defaultDims`, `materialOverrides` objeto|lista); o formato novo prevalece. `home_add_furniture` exige as três medidas.
- Saída sempre no formato novo, em metros: móveis (`dimensions`, `rotationDegrees`), busca (`dimensions` no lugar de `dimensionsCm`; a busca textual ainda entende cm), modelos (`defaultDimensions`), cômodos (`publishedAreaSquareMeters`, sem `hasOutline`) e materiais (`indexOfRefraction`, `thicknessMeters`, `maps.color/normal/roughness`).
- Mudança incompatível de saída: clientes que liam `dimensionsCm`, `w/d/h`, `defaultDims` ou `ior` precisam migrar; descrições das ferramentas foram atualizadas e o catálogo deve ser redescoberto.
- `/docs` gera os exemplos com `createPlanFile`/`createHomeFile`/`createModelFile` (mais um plano mínimo de um cômodo) e `examples.test.ts` os valida pelos leitores reais; `docs/data-model.md` ganhou a seção "Contrato público v2".

## Verificação
`packages/app-tools/src/contracts.test.ts` cobre entrada nova/legada, saída v2, busca, modelos e materiais; `pnpm check:tools-parity`, lint, typecheck, testes e build executados antes do commit.
