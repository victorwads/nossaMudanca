# @nossa-mudanca/app-tools

Contrato único das ferramentas que IAs usam para operar o app. Cada ferramenta é declarada **uma vez**,
com nome, descrição, schema zod de entrada, anotações e tipo de saída. Duas implementações usam a mesma
porta:

| Lado | Implementação da porta | Transporte |
| --- | --- | --- |
| Backend (`functions/`) | Firebase Admin SDK (`FirestoreAppTools`) | MCP Streamable HTTP + OAuth |
| Front (`hosting/`, futuro) | Firestore Web SDK | WebMCP do Chrome (`navigator.modelContext`) |

O pacote não depende de Firebase nem do SDK MCP; só de `zod` e de `@nossa-mudanca/planner-core`
(tipos e enums de cômodos e móveis).

## Conteúdo

- `types.ts`: `Move`, `Box`, `Item`, `Photo` etc., espelhando [docs/data-model.md](../../docs/data-model.md).
- `paths.ts`: `formatBoxCode` (CX-NNN), `parsePhotoPath`, `photoStoragePath`.
- `tools.ts`: `schemas` (zod) e `appTools` (definições). `ToolInput<'add_item'>` é o tipo da entrada já validada.
- `port.ts`: `ToolContext = { uid, name?, photoURL? }` e as portas por domínio (`MovesPort`, `BoxesPort`,
  `ItemsPort`, `PhotosPort`, `AudiosPort`, `ApartmentPort`, `TruckPort`). Remoções são lógicas
  (`deletedAt`/`deletedBy`, ver docs/data-model.md) e não existe exclusão de mudança. `AppToolsPort` é a união delas. **Toda implementação deve checar `uid ∈ members`.**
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

## Uso no front (WebMCP, a implementar)

```ts
import { createJsonSchemaTools, type AppToolsPort } from '@nossa-mudanca/app-tools';

const port: AppToolsPort = createWebAppTools(db, storage); // Firestore Web, mesma semântica
const tools = createJsonSchemaTools(port, { uid: auth.currentUser.uid });
navigator.modelContext?.provideContext({
  tools: tools.map(({ name, description, inputSchema, annotations, execute }) => ({
    name,
    description,
    inputSchema,
    annotations,
    execute,
  })),
});
```

No front, as rules do Firestore já protegem os dados, mas a implementação deve devolver os mesmos erros
(`not_found` para mudança sem acesso) e as mesmas regras (sequência em transação, soma de itens por nome,
`describedBy: 'ai'`). Para `list_photos`, a URL pode ser a `getDownloadURL` do Storage.

## Scripts

```sh
pnpm --filter @nossa-mudanca/app-tools test
pnpm --filter @nossa-mudanca/app-tools typecheck
```

Ao adicionar uma ferramenta: crie o schema em `schemas`, a definição em `appTools`, o método na porta e
implemente-o em `functions/src/data/firestore-app-tools.ts` (e no front, quando existir).
