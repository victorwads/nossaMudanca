# @nossa-mudanca/app-tools

Contrato único das ferramentas que IAs usam para operar o app. Cada ferramenta é declarada **uma vez**,
com nome, descrição, schema zod de entrada, anotações e tipo de saída. Duas implementações usam a mesma
porta:

| Lado | Implementação da porta | Transporte |
| --- | --- | --- |
| Backend (`functions/`) | Firebase Admin SDK (`FirestoreAppTools`) | MCP Streamable HTTP + OAuth |
| Front (`hosting/`) | Firestore Web SDK + Storage (`createWebAppTools`) | WebMCP do Chrome (`document.modelContext`) |

O pacote não depende de Firebase nem do SDK MCP; só de `zod` e de `@nossa-mudanca/planner-core`
(tipos e enums de cômodos e móveis).

## Conteúdo

- `types.ts`: `Move`, `Box`, `Item`, `Photo` etc., espelhando [docs/data-model.md](../../docs/data-model.md).
- `paths.ts`: `formatBoxCode` (CX-NNN), `parsePhotoPath`, `photoStoragePath`.
- `tools.ts`: `schemas` (zod) e `appTools` (definições). `ToolInput<'add_item'>` é o tipo da entrada já validada.
- `port.ts`: `ToolContext = { uid, name?, photoURL? }` e as portas por domínio (`MovesPort`, `BoxesPort`,
  `ItemsPort`, `PhotosPort`, `AudiosPort`, `ApartmentPort`, `TruckPort`). Remoções são lógicas
  (`deletedAt`/`deletedBy`, ver docs/data-model.md) e não existe exclusão de mudança. `AppToolsPort` é a união delas. **Toda implementação deve checar `uid ∈ members`.**
- `documents.ts`: leitura dos documentos (`toMove`, `toBox`, `toPhoto`…) e as regras puras das ferramentas
  (patches, `newBox`, soma de itens, `validatedReview`, edições da planta, `truckConfigPatch`, visão geral,
  pendências, revisão) e as mensagens de erro (`toolErrors`). Os dois adaptadores só leem/gravam e delegam aqui.
- `parity.ts`: guarda de paridade (`missingToolHandlers`, `diffRegisteredTools`, `toolPortMethods`).
- `registry.ts`:
  - `callAppTool(tool, port, ctx, args)` valida a entrada (inclusive refinements), chama a porta e devolve
    `{ content, isError? }`. Ele mostra `AppToolError` (`not_found`, `forbidden`…) e esconde erros internos.
  - `registerAppTools(server, port, ctx)` registra tudo num servidor MCP. `server` é qualquer objeto com
    `registerTool(name, config, handler)`, como o `McpServer` do SDK, sem importar o SDK.
  - `createJsonSchemaTools(port, ctx)` devolve `{ name, description, inputSchema (JSON Schema), annotations,
    execute }`, pronto para o WebMCP.

## Uso no backend (MCP)

```ts
const server = new McpServer({ name: 'nossa-mudanca', version: '0.1.0' });
registerAppTools(server, new FirestoreAppTools(db, files, links), { uid });
```

## Uso no front (WebMCP)

`hosting/src/modules/assistant/features/webmcp`: `createWebAppTools({ db, files })` implementa a porta com o
Firestore Web (as rules valem; `permission-denied` vira `not_found`) e `WebMcpBridge` (montado em `App.tsx`)
registra as ferramentas com `document.modelContext.registerTool(tool, { signal })` (ou `navigator.modelContext`
em Chrome antigo), só quando a API existe e há usuário logado. A mudança aberta vira o `moveId` padrão. Logout
ou troca de mudança abortam o `signal` e desregistram. O adaptador é carregado sob demanda (chunk próprio).
Diferenças do SDK web: consultas não entram em transação, então `add_item` acha o homônimo antes e relê o
documento na transação, e `update_box` lê a cadeia de mães doc a doc. `list_photos`/`get_audio` usam
`getDownloadURL` (`urlExpiresAt` = `9999-12-31…`, a URL não expira).

## Guarda de paridade

`pnpm check:tools-parity` (na raiz; roda no CI de hosting e functions) falha se alguma ferramenta declarada não
tiver implementação nos dois lados: os adaptadores são `satisfies AppToolsPort` / `implements AppToolsPort`
(typecheck) e os testes `functions/src/data/tools-parity.test.ts` e
`hosting/src/modules/assistant/features/webmcp/services/toolsParity.test.ts` comparam `appToolNames` com os
métodos da porta e com os nomes efetivamente registrados no MCP e no WebMCP.

## Scripts

```sh
pnpm --filter @nossa-mudanca/app-tools test
pnpm --filter @nossa-mudanca/app-tools typecheck
```

Ao adicionar uma ferramenta: crie o schema em `schemas`, a definição em `appTools`, o método na porta e
implemente-o em `functions/src/data/firestore-app-tools.ts` e em
`hosting/src/modules/assistant/features/webmcp/services/webAppTools.ts` (o guarda de paridade cobra os dois).