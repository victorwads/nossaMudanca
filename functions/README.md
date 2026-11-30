# functions — servidor MCP do Nossa Mudança

Uma única Cloud Function HTTP (v2), `mcp`, em `southamerica-east1`. Ela é um servidor
[MCP](https://modelcontextprotocol.io) (Streamable HTTP, sem sessão) para IAs, como o DSH,
operarem o app **agindo como o usuário autenticado**. Também é o servidor de autorização
OAuth 2.1 dele, e o login é o próprio Firebase Auth do app (Google).

As ferramentas são declaradas uma vez em [`@nossa-mudanca/app-tools`](../packages/app-tools/README.md).
Aqui ficam só a implementação da porta com o Admin SDK (`src/data`) e o transporte HTTP/OAuth
(`src/http`, `src/auth`).

## Ferramentas

Cada nome é gerado como `<module>_<nome-local>`. **Sem aliases**: clientes devem redescobrir `tools/list`
e atualizar chamadas salvas. Isso evita expor operações duplicadas.

| Módulo · domínio | Ferramentas |
| --- | --- |
| `move` · Mudanças | `move_list`, `move_create` (o criador entra em `members` e `memberProfiles`), `move_update` (nome, origem/destino `{address, scheduledAt}`, `notes`). Não há exclusão de mudança. |
| `boxes` · Caixas | `boxes_list_boxes`, `boxes_get_box` (itens + fotos), `boxes_create_box` (CX/CR/CI-NNN, `prefix`), `boxes_update_box` (nome, categoria, dimensões, mãe, frágil, `transport`), `boxes_change_box_code` (troca o prefixo, retomável), `boxes_remove_box` |
| `boxes` · Itens | `boxes_add_item`, `boxes_update_item` (nome, quantidade, descrição), `boxes_remove_item` |
| `boxes` · Fotos | `boxes_list_photos` (com URL temporária de 15 min), `boxes_get_photo_image` (bloco de imagem), `boxes_set_photo_description` (`describedBy: 'ai'`), `boxes_set_photo_extracted_text` (OCR, `extractedBy: 'ai'`; `''` = sem texto), `boxes_upload_photo` (base64, até 10 MB), `boxes_remove_photo` |
| `boxes` · Áudios | `boxes_list_audios` (com URL temporária), `boxes_get_audio` (URL e, se pedido, base64), `boxes_set_audio_transcript` (`transcribedBy: 'ai'`), `boxes_remove_audio` |
| `home` · Planta e móveis | `home_get_plan`, `home_search_furniture`, `home_add_room`, `home_update_room`, `home_add_furniture`, `home_update_furniture` (inclui `transport`), `home_remove_furniture` |
| `home` · Materiais e modelos | `home_list_materials`, `home_get_material`, `home_list_models`, `home_create_model`, `home_update_model` |
| `move` · Resumo | `move_get` (metadados e contagens, sem conteúdo das caixas) |
| `boxes` · Busca | `boxes_search` (EmbeddingGemma 300M, resultados por significado com fonte e trecho; fallback textual explícito) |
| `boxes` · Mídias pendentes | `boxes_list_pending_media` (varre a mudança inteira; pendências de descrição, texto e transcrição com URL temporária) |
| `boxes` · Revisão de itens | `boxes_list_boxes_needing_review` (caixas com `aiReview` pendente: itens, transcrições, descrições/textos das fotos), `boxes_mark_box_ai_validated` (com `expectedContentChangedAt` contra corrida). Upload/remoção de foto ou áudio marca a caixa como pendente. |
| `truck` · Caminhão | `truck_get_plan` (configuração e último resultado), `truck_update_config` (preset ou medidas do baú, `defaultBoxCm`) |

Prompt MCP (`prompts/list`): `processar_midias_pendentes(moveId)` instrui a IA a chamar
`boxes_list_pending_media`, baixar cada mídia, descrever a foto, extrair o texto visível e transcrever os
áudios, gravando tudo com as ferramentas (marcado como `ai`). Depois usa
`boxes_list_boxes_needing_review` e reconcilia os itens antes de `boxes_mark_box_ai_validated`.

Os dados seguem [docs/data-model.md](../docs/data-model.md). Toda ferramenta com sufixo `remove_*` é exclusão lógica
(`deletedAt`/`deletedBy`), e o app e o MCP ignoram o que foi removido. Edições da planta são
validadas com `parseApartmentPlan` (`@nossa-mudanca/planner-core`) antes de gravar.

**Autorização.** O Admin SDK ignora as rules, então toda ferramenta lê `moves/{id}` e exige
`uid ∈ members` antes de ler ou escrever. Mudança inexistente e mudança sem acesso dão o mesmo
`not_found`, para não revelar IDs. `boxes_create_box` gera `CX-NNN` numa transação sobre
`moves/{id}.boxSequences`, pulando códigos que já existam.

A busca vetorial roda na própria `mcp`, sem criar outra função. Veja o [contrato e a estratégia de cache](../docs/pesquisa-busca-semantica.md#implementação-atual-da-ferramenta-boxes_search). Para ver o catálogo atualizado, reconecte o MCP no DSH.

## IA (Genkit)

`src/ai` tem a camada de provedor (OpenAI/Anthropic/Gemini), o registro de consumo em
`users/{uid}/aiUsage` e o flow `describePhoto`. Ainda não é exposta por nenhuma função; ver
[src/ai/README.md](src/ai/README.md) e a seção "IA local" do README da raiz.

## Rotas (relativas à raiz da função)

| Rota | Uso |
| --- | --- |
| `POST /mcp` | Endpoint MCP (Bearer obrigatório) |
| `/.well-known/oauth-protected-resource[/mcp]`, `/.well-known/oauth-authorization-server`, `/.well-known/openid-configuration` | Descoberta OAuth |
| `/register`, `/authorize`, `/token`, `/revoke` | OAuth (registro dinâmico, PKCE S256, refresh com rotação) |
| `GET /mcp/login`, `GET /mcp/flow`, `POST /mcp/complete` | Tela de consentimento + login Google |
| `GET /mcp/photo/{token}` | Link temporário de foto |

## Conectar o DSH

Adicione um servidor Streamable HTTP com OAuth no gerenciador de MCP do DSH (config do
`@deepseek-ai/dsh-mcp-manager`) e autorize explicitamente pela UI:

```jsonc
{
  "servers": {
    "nossamudanca": {
      "transport": "streamable-http",
      "url": "<URL do MCP>",
      "oauth": { "credentialKey": "mcp-client/nossamudanca" },
      "enabled": true
    }
  }
}
```

| Ambiente | URL do MCP (`url`) |
| --- | --- |
| Emulador (Docker) | `http://127.0.0.1:5001/nossamudanca/southamerica-east1/mcp/mcp` |
| Produção (com rewrites do Hosting) | `https://nossamudanca.web.app/mcp` |

Use exatamente essa URL (o token fica preso a ela como *resource*) e o mesmo host
(`127.0.0.1`, não `localhost`) no navegador. Outros clientes MCP com OAuth funcionam igual,
por exemplo `npx -y mcp-remote <url> --allow-http` no emulador.

### Fluxo de login

1. O cliente chama `POST /mcp` sem token e recebe `401` com `WWW-Authenticate: resource_metadata=…`.
2. Ele descobre o servidor de autorização, se registra em `/register` e abre `/authorize` (PKCE S256) no navegador.
3. `/authorize` guarda o pedido (10 min) e redireciona para `/mcp/login?flow=…`. A página mostra o cliente e o
   redirect, faz login Google pelo Firebase Auth (Auth Emulator no Docker) e envia o ID token a `/mcp/complete`.
4. O servidor verifica o ID token com revogação, exige login Google verificado e recente (≤ 10 min), confere a
   `Origin` e devolve um redirect ao cliente com um código de uso único (2 min).
5. O cliente troca o código em `/token` e recebe um access token opaco de 1 h e um refresh token de 30 dias, com
   rotação. Os tokens ficam em `oauth_*` no Firestore só como digest SHA-256 e carregam o `uid`. Cada chamada
   revalida o usuário (desativado ou com sessões revogadas perde o acesso).

No emulador, o popup do Auth Emulator aceita qualquer conta Google sintética. Para o usuário ver dados, o
`uid` dele precisa estar em `members` de alguma mudança.

## URL base (issuer)

`src/config.ts` define a raiz pública das rotas e nunca a deriva de cabeçalhos:

- Emulador (`FUNCTIONS_EMULATOR=true`): `http://127.0.0.1:5001/nossamudanca/southamerica-east1/mcp`. Como o
  issuer tem caminho, a descoberta usa `{issuer}/.well-known/openid-configuration`, que também é servido.
- Produção: `https://nossamudanca.web.app`, o que **exige rewrites no Hosting** antes do `**` (função `mcp`,
  região `southamerica-east1`) para `/mcp`, `/mcp/**`, `/.well-known/**`, `/authorize`, `/token`, `/register`
  e `/revoke`.
- `MCP_BASE_URL` sobrescreve, por exemplo em `functions/.env`: só HTTPS em produção (como a URL `*.run.app`
  da função enquanto os rewrites não existem) e só HTTP loopback no emulador. Fora do `web.app`, o domínio
  precisa estar nos domínios autorizados do Firebase Auth para o popup funcionar.

Fotos usam links próprios (`mcp_photo_links`, só o digest do token, 15 min, revalidando o membro). Assim não
dependem de `signBlob`/IAM. Configure uma política de TTL do Firestore no campo `expireAt` dessa coleção
para limpeza automática.

## Build e testes

```sh
pnpm --filter ./functions build      # tsc (typecheck) + esbuild -> lib/index.js
pnpm --filter ./functions test       # unitários; os de Firestore rodam com o emulador:
FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 pnpm --filter ./functions test
pnpm --filter ./functions test:e2e   # OAuth + MCP ponta a ponta contra os emuladores do Docker
```

O esbuild embute `@nossa-mudanca/app-tools` (via alias e `paths` do tsconfig) porque o deploy instala
dependências com npm, que não entende `workspace:`. As dependências de runtime do `package.json` ficam
externas. `build:watch` usa `esbuild --watch` (o container `web` o executa).
