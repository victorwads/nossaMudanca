# Modelo de dados (contrato entre app e MCP)

Tudo pertence a uma mudança. Acesso: somente uids em `members` (ver firestore.rules / storage.rules).

```text
moves/{moveId}
  name, members: string[], memberProfiles: { [uid]: { name, photoURL? } },
  createdBy, createdAt, lastBoxSequence,
  origin?: { address?, scheduledAt? }, destination?: { address?, scheduledAt? },
  notes?: string                          # notas livres descrevendo a mudança

moves/{moveId}/boxes/{boxCode}            # boxCode = "CX-001"
  code, name?,                            # nome livre ("Panelas"); o código CX-NNN não muda
  category?, dimensions?: { widthCm, heightCm, depthCm },
  itemCount, photoCount, audioCount?, createdAt, updatedAt, updatedBy, deletedAt?, deletedBy?

moves/{moveId}/boxes/{boxCode}/items/{itemId}
  name, quantity, description?, photoCount, createdAt, updatedAt, updatedBy, deletedAt?, deletedBy?

moves/{moveId}/boxes/{boxCode}/photos/{photoId}            # fotos soltas da caixa
moves/{moveId}/boxes/{boxCode}/items/{itemId}/photos/{photoId}   # fotos do item
  storagePath, contentType, sizeBytes?, width?, height?,   # sizeBytes ausente em fotos antigas
  description?: string | null,    # vazio = pendente de descrição (IA via MCP)
  describedBy?: 'user' | 'ai', describedAt?,
  uploadedBy, createdAt, deletedAt?, deletedBy?
```

Storage: `moves/{moveId}/boxes/{boxCode}/photos/{photoId}.{ext}` e
`moves/{moveId}/boxes/{boxCode}/items/{itemId}/photos/{photoId}.{ext}`.

Fotos de caixa e de item são coleções diferentes: não misturar.
Itens não ficam mais em array no documento da caixa (migrar o que existir).

## Planejamento (apartamento e caminhão)

Lógica pura (sem React/Firebase) fica em `packages/planner-core` (portada do appinterface: geometria de cômodos, móveis, carga do caminhão). Front e MCP usam o mesmo pacote.

```text
moves/{moveId}/plans/apartment
  version: 1, name, updatedAt, updatedBy,
  rooms: Room[]                 # metros; formato do appinterface (id, name, kind, x, y, width, depth, outline?, walls?...)
  furniture: Furniture[]        # { id, name, kind, roomId?, w, d, h (m), x, z, rotation (graus), goesInTruck: boolean, weightKg? }
  source?: 'appinterface-json' | 'template-high' | 'manual'
  material?, materials?          # piso do appinterface (guardado mesmo sem uso no app)
  # Furniture opcionais: elevation (m, base acima do piso), color, notes. kind: furniture | appliance |
  # bed | box | electronics | fixture | decor | other. Exemplo pronto: docs/samples/apartamento-high.json

moves/{moveId}/plans/truck
  version: 1, updatedAt, updatedBy,
  truck: { length, width, height }  # metros
  defaultBoxCm: { width, height, depth }   # medida usada para caixas sem medidas
  placements?: Placement[]          # resultado salvo do empacotamento (opcional; pode ser recalculado)
```

Ordem das fases: Encaixotar → Apartamento novo (planta + móveis) → Caminhão (caixas com medidas + móveis com goesInTruck) → Desencaixotar.

## Áudios da caixa

```text
moves/{moveId}/boxes/{boxCode}/audios/{audioId}
  storagePath, contentType, durationMs, sizeBytes,
  transcript?: string | null,     # vazio = pendente (transcrição via MCP/IA)
  transcribedBy?: 'user' | 'ai', transcribedAt?,
  uploadedBy, createdAt, deletedAt?, deletedBy?
```

Storage: `moves/{moveId}/boxes/{boxCode}/audios/{audioId}.{webm|m4a|ogg}` (audio/*, até 20 MB).
## Exclusão lógica (soft delete)

Remoções feitas pelo MCP nunca apagam nada fisicamente (nem documentos, nem arquivos do Storage):
gravam `deletedAt` (ISO) e `deletedBy` (uid) em caixas, itens, fotos, áudios e, dentro de
`plans/apartment.furniture[]`, no próprio móvel. Mudanças (`moves/{id}`) nunca são excluídas.

- Qualquer leitura (app e MCP) ignora o que tem `deletedAt`, e também o que está dentro de algo
  removido (itens/fotos/áudios de caixa removida, fotos de item removido).
- Contadores acompanham: remover item faz `itemCount - 1`, foto `photoCount - 1` no dono (caixa ou
  item), áudio `audioCount - 1` na caixa. Remover a caixa não mexe nos contadores dela.
- Códigos de caixas removidas não são reutilizados (a sequência pula documentos existentes).
- O app, ao salvar a planta, preserva os móveis removidos que já estão no documento.

## Processamento de mídia por IA

Fotos (de caixa e de item) têm dois campos independentes preenchidos pela IA ou pelo usuário:
- `description` (+ describedBy, describedAt): o que aparece na foto.
- `extractedText` (+ extractedBy, extractedAt): texto lido na imagem (OCR); string vazia = verificado, sem texto.
Áudios têm `transcript` (+ transcribedBy, transcribedAt).
Pendente = campo ausente ou null.

## Revisão de itens pela IA

Campos na caixa (moves/{moveId}/boxes/{boxCode}):
- `aiReview`: { status: 'pending' | 'validated', validatedAt?, validatedBy? ('ai'), contentChangedAt }
- Qualquer upload/remoção de foto (caixa ou item) ou áudio, no app ou no MCP, grava `aiReview.status = 'pending'` e `contentChangedAt = now`.
- A IA (tarefa recorrente via MCP) lê transcrições e descrições/textos das fotos, atualiza os itens da caixa e chama `mark_box_ai_validated`, que grava status 'validated' e validatedAt.
- Caixas sem `aiReview` e com fotos/áudios contam como 'pending'.
- App: ícone de check verde ao lado do nome (lista e detalhe) quando status = 'validated'.

## Caixa dentro de caixa

Campo opcional na caixa: `parentBoxCode?: string | null` — código da caixa mãe (mesma mudança). Só um campo; sem mudança de estrutura.
Não permitir a própria caixa nem ciclos (A dentro de B dentro de A). Remover a caixa mãe não altera as filhas (mostrar o vínculo como "caixa removida").

## Caixa fechada (manual)

Campo na caixa: `closed?: { at, by }` (ausente = aberta). Marcado/desmarcado pelo usuário na aba Detalhes ("Caixa fechada").
- Check verde ao lado do nome = caixa fechada (decisão do usuário), NÃO a revisão da IA.
- Relógio = revisão da IA pendente (aiReview.status = 'pending'); independe de fechada.

## Contribuidores e ordenação das caixas

- Campo na caixa: `contributors: string[]` (uids). Toda escrita de um usuário na caixa ou dentro dela (criar, editar, item, foto, áudio, fechar), pelo app ou pelo MCP, faz arrayUnion do uid; `updatedAt` é atualizado no mesmo batch. Caixas antigas: derivar de createdBy/uploadedBy/updatedBy na leitura até serem regravadas.
- Nomes vêm de `memberProfiles` da mudança.
- Lista de caixas — ordem: (1) abertas com itens, por `updatedAt` desc; (2) vazias (sem itens), por `updatedAt` desc; (3) fechadas, por `updatedAt` desc.
- Filtro "Minhas caixas": caixas em que o usuário está em `contributors` (mesma ordenação).

## Caixa frágil

Campo na caixa: `fragile?: boolean` (+ opcional `fragileNote?: string`, ex.: "Contém vidro").
- App: toggle "Frágil" na aba Detalhes; ícone de frágil (taça) na lista e no cabeçalho.
- Etiqueta normal da caixa frágil: faixa "FRÁGIL" visível.
- Etiqueta separada de frágil: página inteira com "FRÁGIL" bem grande + ícone de taça + "Cuidado — contém vidro / pode quebrar" (ou fragileNote) + código da caixa pequeno; quantidade própria (padrão 2) impressa junto.
- MCP/WebMCP: update_box aceita fragile e fragileNote; leituras devolvem os campos.

## Prefixos e troca de código da caixa

O ID do documento continua sendo o código (moves/{moveId}/boxes/{code}).
- Prefixos e sequências independentes por mudança: `CX` (vai no caminhão, padrão), `CR` (vai no carro), `CI` (caixa interna, dentro de outra caixa). Contadores em `moves/{moveId}.boxSequences: { CX, CR, CI }` (migrar `lastBoxSequence` → `boxSequences.CX`).
- Campo `transport: 'truck' | 'car'` (CR = car). Caixa com `parentBoxCode` deve usar `CI`.
- **Trocar código** (`change_box_code(moveId, boxCode, prefix)`): gera o próximo código do prefixo; copia o doc da caixa e TODAS as subcoleções (items, items/*/photos, photos, audios) para o novo ID (sem mover arquivos do Storage — storagePath continua válido); atualiza referências (parentBoxCode das filhas, planos do caminhão); o doc antigo vira lápide: `deletedAt`, `renamedTo: novoCódigo` (subcoleções antigas apagadas). Links antigos (/caixas/CX-012) redirecionam para o novo código. Operação em lotes/transação com verificação de conflito.
- Sugestão automática: ao marcar "dentro da caixa…", oferecer trocar para CI; ao marcar transporte carro, oferecer CR.
- Caixas internas e de carro normalmente não são etiquetadas (identificação por foto/descrição).
- Implementação única em `packages/app-tools/src/boxCodes.ts` (MCP, WebMCP e app). Estado da troca: no antigo,
  `codeChange: { to, startedAt, by }` enquanto copia; no novo, `renamedFrom` e `codeMigration: { from, state:
  'copying' | 'cleaning' | 'done', startedAt, by, finishedAt? }`. Enquanto `copying`, o novo fica oculto (`deletedAt`);
  a troca final (transação) só acontece se o `updatedAt` do antigo não mudou durante a cópia (senão copia de novo).
  Repetir `change_box_code` com o mesmo prefixo retoma/conclui; leituras do código antigo apontam o novo (`renamedTo`).
- Caminhão: só entram caixas de primeiro nível (sem `parentBoxCode`), com prefixo CX e `transport` caminhão.

## Proposta: IA por usuário e consumo de tokens (NÃO implementado — aguardando aprovação)

```text
users/{uid}
  displayName, photoURL,
  ai: { enabled: boolean, textProvider: 'openai'|'anthropic'|'gemini', visionProvider, audioProvider,
        embeddingModel: 'qwen3-embedding-0.6b'|'gemini-embedding-001'|..., updatedAt }

users/{uid}/aiUsage/{YYYY-MM}__{provider}__{model}      # agregado mensal, só FieldValue.increment
  period, provider, model, kind: 'generate'|'embedding'|'transcription',
  requests, inputTokens, cachedInputTokens, outputTokens, reasoningTokens,
  embeddingTokens, audioSeconds, images,
  byModality: { text: {requests, inputTokens}, image: {requests, inputTokens, images},
                audio: {requests, inputTokens, seconds} },
  estimatedCostUsd, updatedAt

users/{uid}/aiRequests/{autoId}                          # log detalhado opcional, expira por TTL
  provider, model, task: 'describe_photo'|'ocr'|'transcribe'|'review_box'|'embed'|'chat',
  modalities: ['text','image','audio'], inputTokens, cachedInputTokens, outputTokens,
  moveId?, boxCode?, latencyMs, ok, error?, createdAt, expireAt (+30 dias)
```

Rules: `users/**` leitura para qualquer usuário logado; escrita no próprio `users/{uid}` só nos campos `ai.*`/perfil; `aiUsage` e `aiRequests` escritos SÓ pelo backend (Admin SDK) para o consumo não ser forjado.
Provedor trocável: interface única no backend (Genkit/AI SDK) que recebe a tarefa e devolve texto + uso normalizado; o registro de uso fica num único ponto.
Embeddings: OpenAI `text-embedding-3-*`, Gemini `gemini-embedding-001` (texto, até 3072 dims com redução para 768/1536) ou Qwen3-Embedding aberto; imagem no mesmo espaço só via Vertex `multimodalembedding@001` ou CLIP/SigLIP.
