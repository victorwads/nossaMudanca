# functions — servidor MCP do Nossa Mudança

Uma única Cloud Function HTTP (v2), `mcp`, em `southamerica-east1`. Ela é um servidor
[MCP](https://modelcontextprotocol.io) (Streamable HTTP, sem sessão) para IAs, como o DSH,
operarem o app **agindo como o usuário autenticado**. Também é o servidor de autorização
OAuth 2.1 dele, e o login é o próprio Firebase Auth do app (Google).

As ferramentas são declaradas uma vez em [`@nossa-mudanca/app-tools`](../packages/app-tools/README.md).
Aqui ficam só a implementação da porta com o Admin SDK (`src/data`) e o transporte HTTP/OAuth
(`src/http`, `src/auth`).

## Ferramentas

`list_moves`, `list_boxes`, `get_box`, `create_box`, `update_box`, `add_item`, `update_item`,
`remove_item`, `list_photos` (com URL temporária de 15 min), `get_photo_image` (bloco de imagem),
`set_photo_description` (`describedBy: 'ai'`) e `upload_photo` (base64, até 10 MB).
Os dados seguem [docs/data-model.md](../docs/data-model.md).

**Autorização.** O Admin SDK ignora as rules, então toda ferramenta lê `moves/{id}` e exige
`uid ∈ members` antes de ler ou escrever. Mudança inexistente e mudança sem acesso dão o mesmo
`not_found`, para não revelar IDs. `create_box` gera `CX-NNN` numa transação sobre
`moves/{id}.lastBoxSequence`, pulando códigos que já existam.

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
