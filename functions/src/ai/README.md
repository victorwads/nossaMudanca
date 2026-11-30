# Camada de IA (Genkit) — fundação

Implementa a parte de backend da proposta "IA por usuário e consumo de tokens"
([docs/data-model.md](../../../docs/data-model.md)). **Nada daqui é exposto ainda**: `src/index.ts`
não importa `src/ai`, então o deploy da `mcp` não muda nem exige secrets.

| Arquivo | Papel |
| --- | --- |
| `secrets.ts` | `defineSecret` de `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` (`AI_SECRETS`) e `readAiKeys()` em runtime |
| `genkit.ts` | `createAi(keys)`: instância do Genkit só com os plugins que têm chave (`@genkit-ai/google-genai`, `@genkit-ai/compat-oai/openai`, `@genkit-ai/anthropic` — plugin oficial do Genkit, versionado junto) |
| `providers.ts` | `resolveProvider({task, preference, available})`: `auto`/`openai`/`anthropic`/`google` (`gemini` = `google`), ordem do `auto` por tarefa, fallback marcado (`fallback: true`) |
| `usage.ts` | `normalizeUsage` (inputTokens, cachedInputTokens, outputTokens, reasoningTokens, imagens, áudios, modalidades) e `recordUsage` em `users/{uid}/aiUsage/{YYYY-MM}__{provider}__{model}` só com `FieldValue.increment` (período no fuso America/Sao_Paulo) |
| `flows/describe-photo.ts` | Flow `describePhoto` (visão + OCR): entrada/saída zod; uid vem de `context.auth.uid` |
| `runtime.ts` | `createAiRuntime(db)` / `getAiRuntime(db)` (preguiçoso, lê chaves na 1ª chamada) e a preferência `users/{uid}.ai.visionProvider` |
| `dev.ts` | Entrada da Genkit Developer UI (só com emulador) |

`@genkit-ai/firebase` está instalado para a próxima etapa (Genkit Monitoring via `enableFirebaseTelemetry`
e/ou `onCallGenkit`), ainda não usado.

## Decisão pendente: regra de 1 função

Hoje o projeto tem uma única Function (`mcp`). Opções para expor os flows:

1. **Dentro da `mcp`** (mantém a regra): uma ferramenta MCP chama
   `getAiRuntime(db).flows.describePhoto(input, { context: { auth: { uid } } })` com o uid do token.
   Exige `secrets: AI_SECRETS` no `onRequest` da `mcp`.
2. **Nova função `ai`** com `onCallGenkit` (callable do app, com App Check/Auth): quebra a regra, mas
   separa memória/timeout/escala da IA do MCP.

Em ambos os casos, **antes do deploy** crie os secrets (`firebase functions:secrets:set OPENAI_API_KEY`
etc.); se uma função referenciar um secret inexistente, o deploy (inclusive o do CI) falha.
Também falta: rules de `users/**` (`aiUsage` só backend) e o log opcional `aiRequests` com TTL.
