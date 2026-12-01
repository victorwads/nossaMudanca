# Pesquisa: busca semântica (embeddings) no Nossa Mudança

Registro da pesquisa de 29/11/2026. Implementado depois como embeddings NO APARELHO (EmbeddingGemma +
cosseno local): ver docs/data-model.md, "IA por usuário, consumo e embeddings no aparelho".

As opções de provedores avaliadas na pesquisa abaixo são históricas. A implementação atual não usa inferência em nuvem para embeddings.

## Implementação atual da ferramenta `boxes_search`

No Assistente, a consulta é convertida em vetor no próprio aparelho, pelo worker já usado para
indexar, e respeita as configurações e o consentimento locais. No MCP, a única função `mcp`
gera o vetor com Transformers.js em CPU: mesmo EmbeddingGemma 300M ONNX `q4`, prefixo de
consulta `task: search result | query: …`, MRL 768 → 512 e renormalização do navegador.
O primeiro pedido com um índice válido pode baixar ~230 MB do Hugging Face; o cache em `/tmp`
e a sessão ONNX são reaproveitados enquanto a instância estiver ativa. Há um prazo de 45 s para
a inferência (incluindo carga); se estourar, a chamada usa texto. A consulta não é enviada ao Hugging Face.

Ambos leem `moves/{moveId}/embeddings`, sem criar índice vetorial adicional, e calculam cosseno
sobre os vetores existentes (corte 0,3). Usam o melhor trecho por documento vivo e descartam trechos
de outro modelo/dimensão, antigos ou órfãos. Cada hit traz score, código e nome da caixa,
nome do item quando aplicável, caminho, trecho curto e origem (`box`, `item`, `photo_description`,
`photo_text` para OCR, ou `audio_transcript`). Fotos antigas juntam descrição e OCR no vetor:
se o trecho contém ambos, a origem é estimada pela coincidência literal e pelo tamanho do campo no trecho.

`limit` padrão: 8; máximo: 20. `mode: "vector"` também pode retornar zero hits. Se não houver
vetores válidos ou o índice/embedding da consulta estiver indisponível, `mode: "text"` e
`fallbackReason` explicam o modo alternativo; o score textual é a proporção de termos encontrados
sem diferenciar maiúsculas ou acentos. Não é comparável ao cosseno.

As seções abaixo preservam as alternativas da pesquisa original.

## Objetivo
Buscar "onde está o item X" num índice único com itens, descrições e textos das fotos, transcrições dos áudios e (opcional) embedding da própria imagem.

## O que o Firebase oferece
- **Firestore Vector Search** (nativo): campo vetorial (`FieldValue.vector([...])`) + índice vetorial de campo único (gcloud) + consulta `findNearest` (COSINE, EUCLIDEAN, DOT_PRODUCT).
  - Máx. 2048 dimensões (OpenAI `text-embedding-3-small` = 1536 ✓; `-large` = 3072 → usar `dimensions: 1024`).
  - Até 1000 resultados por consulta; pode combinar com filtros de igualdade (ex.: `moveId`) se o índice for composto.
  - Só pelos SDKs de servidor (Node Admin/Python/Go/Java): a busca tem de passar pelo backend (MCP/Function), não pelo app web direto.
  - Docs: https://firebase.google.com/docs/firestore/vector-search
- **Extensão "Vector Search with Firestore"** (googlecloud/firestore-vector-search): gera embeddings automaticamente ao escrever documentos (Gemini/Vertex, OpenAI ou endpoint próprio) e expõe uma função de consulta. Instala funções próprias → conflita com a regra "uma única Function". https://extensions.dev/extensions/googlecloud/firestore-vector-search
- **Semantic Search with Vertex AI** (extensão alternativa, usa Vertex Vector Search; mais caro/complexo).

## Proposta recomendada
1. **Coleção de índice** `moves/{moveId}/searchIndex/{docId}` com: `kind` (item | photo | audio | box), `boxCode`, `itemId?`, `text` (o texto que foi embedado), `embedding` (vector 1536), `sourcePath`, `updatedAt`. Um doc por item/foto/áudio/caixa.
2. **Geração dos embeddings**:
   - Opção A (sem novas Functions, respeita a regra de 1 função): o validador de 5 min (ou a própria função `mcp`, numa tool `reindex_search`) gera os embeddings quando processa a caixa: OpenAI `text-embedding-3-small` ou modelo local na máquina do Victor.
   - Opção B (tempo real): trigger `onDocumentWritten` em boxes/items/photos/audios → precisa de Functions extras (quebra a regra de 1 função). Alternativa: registrar os gatilhos dentro do mesmo codebase só se o Victor liberar.
   - Imagens: usar a descrição + texto extraído (OCR) como texto embedado (simples e barato). Embedding multimodal da imagem (CLIP/local ou Vertex multimodal) é opcional, num campo separado.
   - Transcrição: Whisper local (já existe) ou OpenAI `gpt-4o-mini-transcribe`; visão: `gpt-4o-mini` para descrição/OCR.
3. **Busca**: tool MCP `search_move(moveId, query)` e endpoint usado pelo app (via a função `mcp` com auth do Firebase) → embed da consulta → `findNearest(limit 10, COSINE)` filtrado por `moveId` → devolve "está na CX-003 (item 'cabo HDMI', trecho do áudio...)".
4. **Índice vetorial**: `gcloud firestore indexes composite create --collection-group=searchIndex --query-scope=COLLECTION_GROUP --field-config field-path=embedding,vector-config='{"dimension":"1536","flat": "{}"}'` (adicionar ao firestore.indexes.json).
5. **Fallback barato já hoje**: busca textual no app sobre itens + descrições + OCR + transcrições (sem embeddings).

## Custos (ordem de grandeza)
- `text-embedding-3-small`: ~US$0,02 por 1M tokens → centenas de caixas custam centavos.
- Firestore: leituras do findNearest cobradas por documento retornado/varrido (índice flat).

## Decisões pendentes
- Manter a regra de uma única Function (opção A) ou liberar triggers (opção B)?
- Embeddings via OpenAI (chave do Victor, guardar em Secret Manager: `firebase functions:secrets:set OPENAI_API_KEY`) ou local.

## Estado atual e visão de produto

- A pesquisa foi feita antes da consulta vetorial no servidor. Descrição de fotos, OCR, transcrição e revisão de itens rodam nas assinaturas do Victor (DSH + Whisper local), via MCP, pela tarefa de 5 min.
- Se virar produto: mover esse processamento para o backend (chave OpenAI em Secret Manager, fila por mudança, limites de custo por usuário) e oferecer um **assistente de chat no app** que usa as MESMAS ferramentas declaradas em `packages/app-tools` (o contrato já é compartilhado entre MCP e o app; o chat seria mais um cliente dessas tools, com o usuário logado).

## Embedding de imagem + texto (pendente de decisão)

- A OpenAI NÃO tem endpoint de embedding de imagem (só texto). Com OpenAI: embedar a descrição + OCR da foto (texto).
- Imagem e texto no MESMO espaço vetorial (busca "cabo HDMI" encontra a foto direto):
  - **Vertex AI `multimodalembedding@001`** (Google, mesmo projeto Firebase): imagem e texto, 1408 dimensões (cabe no limite de 2048 do Firestore). Pago por imagem/texto, barato.
  - **Local**: CLIP/SigLIP ou Qwen3-VL-Embedding na máquina do Victor — grátis, mas a busca depende da máquina ligada (a consulta precisa do mesmo modelo).
- Recomendação: Vertex multimodal para imagens + texto (tudo no Google, sem chave extra) OU OpenAI só texto (descrições) se quiser manter um fornecedor.

## Firebase AI Logic × Genkit (pesquisa de 30/11)

- **Firebase AI Logic** (ex-"Vertex AI in Firebase"): SDK CLIENTE (Web/Android/iOS/Flutter) que chama o Gemini direto do app, sem backend; a chave fica no Firebase e o acesso é protegido por **App Check**. Provedores: Gemini Developer API (tem camada grátis; no plano Blaze é pago por uso) ou Gemini via Vertex/Agent Platform (exige Blaze). Bom para: chat no app, descrever a foto na hora do upload no próprio celular. Ruim para: processamento em lote/agendado e segredos de outros provedores (OpenAI). https://firebase.google.com/docs/ai-logic
- **Genkit**: framework open source (Node/Go/Python) de BACKEND para fluxos de IA: `flows` tipados (zod), plugins de modelos (Gemini, Vertex, OpenAI, Ollama/local), embedders, retrievers (inclui Firestore Vector Search), tool calling, avaliação e UI de dev local. Roda dentro de Cloud Functions (`onCallGenkit`) ou Cloud Run. https://genkit.dev/docs/js/deployment/firebase/
- **Para o Nossa Mudança**: Genkit dentro da função única `mcp` (ou do mesmo codebase) com flows: describePhoto (visão + OCR), transcribeAudio, reconcileBoxItems e embed/index; ferramentas = as mesmas de packages/app-tools. Disparo: (a) pela fila/estado aiReview, chamado pelo app após upload (callable), ou (b) trigger onDocumentWritten — este cria funções extras (quebra a regra de 1 função). AI Logic fica para o assistente de chat dentro do app, com App Check.

## Multi-provedor e embeddings sem lock-in (30/11)

- **Geração (texto/visão)**: camada genérica com Genkit (plugins OpenAI e Anthropic) ou AI SDK; escolher o provedor por fluxo/config, com fallback quando o crédito mensal de um acabar. Créditos: confirmar que são créditos de API (console da OpenAI / Anthropic), não só da assinatura do chat.
- **Embeddings**: a Anthropic não tem API de embeddings. Para não ficar preso à OpenAI, usar modelo ABERTO e fixo para tudo (documentos e consultas):
  - texto: Qwen3-Embedding (Apache 2.0; 0.6B roda em CPU) — o mesmo que o Victor já usa localmente;
  - imagem+texto no mesmo espaço (opcional): CLIP/SigLIP abertos.
  - Onde rodar: localmente (grátis, depende da máquina ligada), num Cloud Run próprio (CPU, escala a zero) ou num provedor que hospede o mesmo modelo aberto.
- **Regra para poder trocar depois**: cada vetor guarda `embeddingModel` + `dimensions` + o texto de origem; trocar de modelo = reprocessar o índice (barato), sem perder dados.

## Busca vetorial no navegador (30/11)

- `findNearest` do Firestore só existe nos SDKs de servidor (Node/Python/Go/Java); o SDK Web não faz busca vetorial.
- Mas com o volume do app (centenas/milhares de vetores) dá para buscar NO NAVEGADOR: os vetores já estão no cache offline do Firestore; calcular similaridade de cosseno em JS sobre todos leva milissegundos.
- O gargalo é transformar a PERGUNTA em vetor com o MESMO modelo dos documentos:
  - online: pedir só o embedding da consulta ao backend (rápido e barato) e buscar localmente;
  - offline/sem backend: modelo de embedding rodando no navegador (transformers.js/ONNX + WebGPU/WASM). Modelo pequeno e aberto viável: **EmbeddingGemma 300M** (Google, multilíngue, 768 dims reduzíveis, ~200 MB quantizado, baixado uma vez e cacheado) ou multilingual-e5-small. Qwen3-Embedding 0.6B é pesado demais para celular.
- Proposta: escolher um modelo aberto que rode igual no navegador e no servidor (EmbeddingGemma) → indexação no backend, busca 100% local no app, inclusive offline.
