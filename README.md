# nossaMudanca

Aplicativo web para organizar uma mudança por fases: encaixotar (inventário de caixas com etiquetas), carregar o caminhão e desencaixotar. Uma mudança é compartilhada entre os usuários listados em `members`.

## Estrutura

```text
hosting/            # App web (Vite + React + TypeScript), publicado no Firebase Hosting
  src/app/          # Entrada, providers, shell e router principal
  src/modules/       # shell, moves (mudanças), boxes (caixas), labels (etiquetas/impressão), truck (placeholder)
  src/shared/        # config (Firebase), design-system, i18n
  eslint-rules/      # Regras próprias: JSX só no DS, fronteiras de import, camadas Page/ViewModel
functions/          # Firebase Functions (uma única função: mcp) + camada de IA Genkit (src/ai, ainda não exposta)
firestore.rules     # moves/{moveId} e subcoleções acessíveis só por members
storage.rules       # moves/{moveId}/** só para members (imagens até 10 MB)
compose.yaml        # web (Vite) + firebase (emuladores) + genkit (Developer UI)
```

## Desenvolvimento (tudo no Docker)

```sh
docker compose up -d
```

Portas publicadas no host (`localhost`):

| Serviço | Porta |
| --- | ---: |
| App (Vite, usa os emuladores) | [2300](http://localhost:2300) |
| Firebase Emulator UI | [2301](http://localhost:2301) |
| Auth | 2302 |
| Firestore | 2303 |
| Storage | 2304 |
| Functions | 2305 |
| Hosting (serve o build de produção) | [2306](http://localhost:2306) |
| Genkit Developer UI | [2307](http://localhost:2307) |
| Emulator Hub | 2308 |
| Logging | 2309 |
| WebSocket do Firestore | 2310 |

Os dados dos emuladores persistem em `./firebase/emulators`. O build de produção do app usa o Firebase real.

### Gemini Nano no Chrome

1. Use o Chrome para computador atualizado e abra o app via HTTPS (ou `localhost`). Veja os [requisitos da Prompt API](https://developer.chrome.com/docs/ai/prompt-api): pelo menos 22 GB livres no perfil, GPU com mais de 4 GB de VRAM **ou** CPU com pelo menos 4 núcleos e 16 GB de RAM, e rede sem limite de dados para o download inicial.
2. Se a multimodalidade não estiver ativa, habilite `chrome://flags/#prompt-api-for-gemini-nano-multimodal-input` **se a flag existir** na sua versão e reinicie o Chrome, conforme a [documentação do Firebase](https://firebase.google.com/docs/ai-logic/hybrid/web/get-started). A Prompt API web estável (Chrome 148+) não exige token de origin trial para o uso básico; versões anteriores podem exigir flags/recursos experimentais. Se necessário, consulte `chrome://on-device-internals` para diagnosticar a elegibilidade e o download.
3. Em **Configurações > IA** (`/settings/ai`), ligue **Serviços de IA** e, se indicado, clique **Baixar Gemini Nano**. Aguarde o status de disponibilidade. A fila de fotos funciona somente enquanto a aba está aberta e o modelo aceita imagens; pode ser pausada sem parar a fila de embeddings.

O [Firebase AI Logic híbrido](https://firebase.google.com/docs/ai-logic/hybrid/web/configuration-options) oferece `PREFER_ON_DEVICE`, `ONLY_ON_DEVICE` e `PREFER_IN_CLOUD`. O app usa `ONLY_ON_DEVICE` e faz o roteamento explicitamente: **Automático** tenta o Nano para texto geral, e usa Vertex AI → AI Studio quando o Nano não está pronto, falha ou sinaliza que precisa de ferramentas. Sugestões que consultam a mudança vão direto à nuvem. **Gemini Nano (no aparelho)** não faz fallback para a nuvem: não consulta nem altera dados por ferramentas. Cada resposta identifica o provedor e o modelo.

O adaptador local do Firebase não suporta function calling, sessão de chat multi-turn, áudio, vídeo ou PDF. Para contexto textual, o app monta um prompt único com o histórico recente, sem resultados brutos de ferramentas. A Prompt API do Chrome também oferece áudio em dispositivos compatíveis com GPU, mas o app não o usa. O SDK recebe imagens JPEG/PNG inline (outros formatos decodificáveis são convertidos no navegador). A disponibilidade é consultada separadamente para texto e imagem; não enviamos as fotos a um modelo na nuvem.

**QA:** no Chrome 158 desktop de teste, em `localhost`, `LanguageModel` estava presente, mas `availability()` retornou `unavailable` para texto e imagem. O navegador não informou a causa específica; a página interna de diagnóstico estava desativada nesse perfil. Com a Prompt API simulada em uma aba isolada e o Firebase Emulator Suite, o adaptador web do Firebase respondeu no chat com selo Nano, sinalizou necessidade de ferramentas e concluiu descrição/OCR de 3 fotos, mostrando o progresso e o consumo. Isso não valida a qualidade do modelo nativo.

### IA local (Genkit)

O Emulator Suite **não** emula Firebase AI Logic nem Genkit. Os flows de IA (`functions/src/ai`) rodam
na **Genkit Developer UI**, serviço `genkit` do Compose: http://localhost:2307 (porta interna 4000,
com telemetria na 4033 interna). Ela aponta para os emuladores (`FIRESTORE_EMULATOR_HOST=firebase:2303`,
Auth `firebase:2302` e Storage `firebase:2304`), então o
consumo gravado em `users/{uid}/aiUsage` aparece na Emulator UI.

- Chaves: `cp functions/.secret.local.example functions/.secret.local` e preencha `OPENAI_API_KEY`,
  `ANTHROPIC_API_KEY` e/ou `GEMINI_API_KEY` (arquivo ignorado pelo git); depois
  `docker compose up -d --force-recreate genkit`. Sem chave os flows aparecem, mas falham com
  `FAILED_PRECONDITION`. **A chamada ao provedor é real e paga.**
- Ao rodar um flow na UI, informe o contexto `{"auth": {"uid": "<uid do emulador>"}}` (o uid nunca vem da entrada).
- Pela linha de comando: `docker compose exec genkit sh -c "cd functions && pnpm exec genkit flow:run describePhoto '{...}' --context '{\"auth\":{\"uid\":\"u1\"}}'"`.
- Fora do Docker: `FIRESTORE_EMULATOR_HOST=127.0.0.1:2303 pnpm --filter functions genkit:start`.

Detalhes e decisões pendentes: [functions/src/ai/README.md](functions/src/ai/README.md).

## Qualidade (pnpm, dentro de hosting/)

```sh
pnpm lint        # ESLint + Prettier + testes das regras próprias
pnpm typecheck
pnpm test
pnpm build
```

Com o Compose já em execução, rode os testes de emulador a partir da raiz:

```sh
export FIRESTORE_EMULATOR_HOST=127.0.0.1:2303
export FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:2304
pnpm test
pnpm --filter ./functions test
pnpm --filter ./functions test:e2e
```

## Deploy (GitHub Actions)

- Hosting: push em `main` com mudanças em `hosting/**` (PRs geram preview).
- Functions: push em `main` com mudanças em `functions/**`.
- Firestore: push em `main` com mudanças em `firestore.rules`/`firestore.indexes.json`.
- Secret `FIREBASE_SERVICE_ACCOUNT_NOSSAMUDANCA` precisa dos papéis de deploy de Functions, Rules e Hosting.
