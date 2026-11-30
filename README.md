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

- App: http://localhost:5173 — em modo dev sempre usa os emuladores.
- Emulator UI: http://localhost:4000 (Auth 9099, Firestore 8080). Dados persistem em `./firebase/emulators`.
- O build de produção ignora os emuladores e usa o projeto `nossamudanca`.

### IA local (Genkit)

O Emulator Suite **não** emula Firebase AI Logic nem Genkit. Os flows de IA (`functions/src/ai`) rodam
na **Genkit Developer UI**, serviço `genkit` do compose: http://localhost:4033 (dentro do container a
UI usa 4000; a API de telemetria do Genkit usa 4033). Ela roda `genkit start -- tsx --watch src/ai/dev.ts`
apontando para os emuladores (`FIRESTORE_EMULATOR_HOST=firebase:8080`, Auth 9099, Storage 9199), então o
consumo gravado em `users/{uid}/aiUsage` aparece na Emulator UI.

- Chaves: `cp functions/.secret.local.example functions/.secret.local` e preencha `OPENAI_API_KEY`,
  `ANTHROPIC_API_KEY` e/ou `GEMINI_API_KEY` (arquivo ignorado pelo git); depois
  `docker compose up -d --force-recreate genkit`. Sem chave os flows aparecem, mas falham com
  `FAILED_PRECONDITION`. **A chamada ao provedor é real e paga.**
- Ao rodar um flow na UI, informe o contexto `{"auth": {"uid": "<uid do emulador>"}}` (o uid nunca vem da entrada).
- Pela linha de comando: `docker compose exec genkit sh -c "cd functions && pnpm exec genkit flow:run describePhoto '{...}' --context '{\"auth\":{\"uid\":\"u1\"}}'"`.
- Fora do Docker: `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080 pnpm --filter functions genkit:start`.

Detalhes e decisões pendentes: [functions/src/ai/README.md](functions/src/ai/README.md).

## Qualidade (pnpm, dentro de hosting/)

```sh
pnpm lint        # ESLint + Prettier + testes das regras próprias
pnpm typecheck
pnpm test
pnpm build
```

## Deploy (GitHub Actions)

- Hosting: push em `main` com mudanças em `hosting/**` (PRs geram preview).
- Functions: push em `main` com mudanças em `functions/**`.
- Firestore: push em `main` com mudanças em `firestore.rules`/`firestore.indexes.json`.
- Secret `FIREBASE_SERVICE_ACCOUNT_NOSSAMUDANCA` precisa dos papéis de deploy de Functions, Rules e Hosting.
