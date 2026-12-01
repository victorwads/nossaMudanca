# @nossa-mudanca/app-tools

Contrato único das ferramentas que IAs usam para operar o app. Cada módulo declara **uma vez** o identificador, o título de grupo e suas ferramentas. Cada ferramenta
traz só o nome local, título, descrição, schema Zod, exemplo, anotações e handler. Duas implementações usam a mesma
porta:

| Lado | Implementação da porta | Transporte |
| --- | --- | --- |
| Backend (`functions/`) | Firebase Admin SDK (`FirestoreAppTools`) | MCP Streamable HTTP + OAuth |
| Front (`hosting/`) | Firestore Web SDK + Storage (`createWebAppTools`) | WebMCP do Chrome (`document.modelContext`) |

O pacote não depende de Firebase nem do SDK MCP; só de `zod` e de `@nossa-mudanca/planner-core`
(tipos e enums de cômodos e móveis).

## Módulos

| Módulo | Escopo | Exemplos de nomes expostos |
| --- | --- | --- |
| `move` | Mudanças do usuário, membros e visão geral | `move_list`, `move_create`, `move_update`, `move_get` |
| `boxes` | Caixas, itens, códigos, fotos, áudios e revisão por IA | `boxes_search`, `boxes_create_box`, `boxes_change_box_code`, `boxes_list_pending_media` |
| `home` | Planta do apartamento, cômodos, móveis, materiais e modelos | `home_get_plan`, `home_list_materials`, `home_get_material` |
| `truck` | Carga e configuração do caminhão | `truck_get_plan`, `truck_update_config` |

`tools.ts` concatena as declarações de `src/modules/` e gera `<module>_<nome-local>`. Ex.: a declaração
`create_box` de `boxes` vira `boxes_create_box`; o título publicado é “Boxes: Create box”. As UIs
usam o `title` sem o prefixo quando já exibem o agrupador. Os nomes anteriores não são aliases
para não duplicar operações na descoberta: atualize chamadas salvas e redescubra as ferramentas.

## Conteúdo

- `types.ts`: `Move`, `Box`, `Item`, `Photo` etc., espelhando [docs/data-model.md](../../docs/data-model.md).
- `paths.ts`: `formatBoxCode` (CX-NNN), `parsePhotoPath`, `photoStoragePath`.
- `tools.ts`: `appToolModules`, `appTools` e `schemas` derivados. `ToolInput<'boxes_add_item'>` é o tipo da entrada já validada.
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
  - `createJsonSchemaTools(port, ctx)` devolve `name`, `module`, `moduleTitle`, `title` agrupado, `description`, `inputSchema` (JSON Schema), `annotations` e `execute` para WebMCP.
  - `appToolMetadata` expõe `name`, `module`, `moduleTitle`, `title`, `description`, `inputSchema`, `annotations` e `example`, sem handlers, para as páginas de referência.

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
Diferenças do SDK web: consultas não entram em transação, então `boxes_add_item` acha o homônimo antes e relê o
documento na transação, e `boxes_update_box` lê a cadeia de mães doc a doc. `boxes_list_photos`/`boxes_get_audio` usam
`getDownloadURL` (`urlExpiresAt` = `9999-12-31…`, a URL não expira).

## Ferramentas de apresentação do Assistente

`src/assistantUi.ts` declara `ui_show`, ferramenta exclusiva do chat com Zod, ícone e rótulos
pt/en. Ela recebe `items: [{type, id, boxCode?, caption?}]`; `id` é o caminho do documento
para foto/áudio, o código para caixa, `truck` para transporte ou o ID da entidade. Para
texturas do catálogo, use `material`. `boxCode` só é usado para localizar um `item`.
O modelo seleciona o que aparece na conversa. Resultados brutos ficam atrás do chevron, e
as antigas `assistant_show_*` são reconhecidas apenas na visualização do histórico.
`ui_show` não é registrada no MCP nem no `document.modelContext` global, que não têm uma
timeline de chat. A paridade de ferramentas de dados continua estrita entre MCP e WebMCP.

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

Ao adicionar uma ferramenta: use `defineTool` no módulo, sem escrever o prefixo no nome local.
Declare o método na porta e
implemente-o em `functions/src/data/firestore-app-tools.ts` e em
`hosting/src/modules/assistant/features/webmcp/services/webAppTools.ts` (o guarda de paridade cobra os dois).
