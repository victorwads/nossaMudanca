# nossaMudanca

Aplicativo web para organizar uma mudança por fases: encaixotar (inventário de caixas com etiquetas), carregar o caminhão e desencaixotar. Uma mudança é compartilhada entre os usuários listados em `members`.

## Estrutura

```text
hosting/            # App web (Vite + React + TypeScript), publicado no Firebase Hosting
  src/app/          # Entrada, providers, shell e router principal
  src/modules/       # shell, moves (mudanças), boxes (caixas), labels (etiquetas/impressão), truck (placeholder)
  src/shared/        # config (Firebase), design-system, i18n
  eslint-rules/      # Regras próprias: JSX só no DS, fronteiras de import, camadas Page/ViewModel
functions/          # Firebase Functions (uma única função: mcp, futura)
firestore.rules     # moves/{moveId} e subcoleções acessíveis só por members
storage.rules       # moves/{moveId}/** só para members (imagens até 10 MB)
compose.yaml        # web (Vite) + firebase (emuladores Auth e Firestore)
```

## Desenvolvimento (tudo no Docker)

```sh
docker compose up -d
```

- App: http://localhost:5173 — em modo dev sempre usa os emuladores.
- Emulator UI: http://localhost:4000 (Auth 9099, Firestore 8080). Dados persistem em `./firebase/emulators`.
- O build de produção ignora os emuladores e usa o projeto `nossamudanca`.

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
