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
  labeledAt?: timestamp, labeledBy?: uid,
  itemCount, photoCount, audioCount?, createdAt, updatedAt, updatedBy, deletedAt?, deletedBy?

moves/{moveId}/boxes/{boxCode}/items/{itemId}
  name, quantity, description?, photoCount, createdAt, updatedAt, updatedBy, deletedAt?, deletedBy?

moves/{moveId}/boxes/{boxCode}/photos/{photoId}            # fotos soltas da caixa
moves/{moveId}/boxes/{boxCode}/items/{itemId}/photos/{photoId}   # fotos do item
  storagePath, storageGeneration?, downloadUrl?, contentType, sizeBytes?, width?, height?,   # sizeBytes ausente em fotos antigas
  description?: string | null,    # vazio = pendente de descrição (IA via MCP)
  describedBy?: 'user' | 'ai', describedAt?, describedSource?: MediaSource,
  uploadedBy, createdAt, deletedAt?, deletedBy?
```

Storage: `moves/{moveId}/boxes/{boxCode}/photos/{photoId}.{ext}` e
`moves/{moveId}/boxes/{boxCode}/items/{itemId}/photos/{photoId}.{ext}`.

Fotos de caixa e de item são coleções diferentes: não misturar.
Itens não ficam mais em array no documento da caixa (migrar o que existir).

## Ferramentas MCP e WebMCP

O nome exposto é `<module>_<nome-local>` nos dois transportes. O registro de [app-tools](../packages/app-tools/README.md) é a única fonte:

| Módulo | Escopo | Exemplos |
| --- | --- | --- |
| `move` | Mudanças do usuário, membros e visão geral | `move_list`, `move_get` |
| `boxes` | Caixas, itens, códigos, fotos, áudios e revisão por IA | `boxes_search`, `boxes_create_box`, `boxes_list_pending_media` |
| `home` | Planta do apartamento, cômodos, móveis, materiais e modelos | `home_get_plan`, `home_list_materials` |
| `truck` | Carga e configuração do caminhão | `truck_get_plan`, `truck_update_config` |

`move_get(moveId)` retorna metadados (com `memberProfiles`, `createdAt` e `updatedAt` em ISO ou `null`)
e apenas agregados de documentos vivos: caixas por prefixo, transporte e estado aberto/fechado,
caixas frágeis, itens (documentos, não soma de quantidades), fotos de caixas e itens, áudios e
pendências de IA. `apartment.exists` e `truck.exists` indicam se o documento do plano existe.
Para ler uma caixa específica, use `boxes_get_box`; para localizar o conteúdo, use `boxes_search`.

Use `move_upsert` para criar sem ID ou atualizar com ID; `boxes_upsert_item` sem ID cria ou soma pelo nome, e com ID atualiza. `boxes_list_media` lista fotos e/ou áudios, `boxes_get_media` recebe o `path` retornado pela lista e `type` (`photo` ou `audio`), devolve URL e metadados e, com `includeContent: true`, um bloco de imagem ou áudio em base64 e `boxes_set_media_text` grava a descrição, OCR ou transcrição com proveniência MCP. Caixas, fotos e áudios só são removidos manualmente pelo app; `boxes_remove_item` continua. Os nomes anteriores não são aliases. Atualize chamadas salvas e redescubra as ferramentas; o prompt
`processar_midias_pendentes` manteve o nome e já usa o novo catálogo. Nenhum caminho de dados foi renomeado.

## Planejamento (apartamento e caminhão)

Lógica pura (sem React/Firebase) fica em `packages/planner-core`: geometria de cômodos, móveis e carga do caminhão. Front e MCP usam o mesmo pacote.

```text
moves/{moveId}/plans/apartment
  version: 1, name, updatedAt, updatedBy,
  rooms: Room[]                 # metros; id, name, kind, x, y, width, depth, outline?, walls?, openings?, fixtures?, wallHeight?, ceilingHeight? ...
  furniture: Furniture[]        # armazenado: { id, name, kind, roomId?, w, d, h (m), x, z, rotation (graus), transport: 'none' | 'truck' | 'car', weightKg?, modelId? } (formato interno; arquivos e ferramentas usam dimensions/rotationDegrees, ver "Contrato público v2")
  source?: 'manual' | 'appinterface-json'  # proveniência legada; não define formato de importação
  material?, materials?          # detalhes opcionais de piso (preservados mesmo sem uso no app)
  # Furniture opcionais: elevation (m, base acima do piso), color, notes. kind: furniture | appliance |
  # bed | box | electronics | fixture | decor | other.

moves/{moveId}/plans/truck
  version: 1, updatedAt, updatedBy,
  truck: { length, width, height }  # metros
  defaultBoxCm: { width, height, depth }   # medida usada para caixas sem medidas
  placements?: Placement[]          # resultado salvo do empacotamento (opcional; pode ser recalculado)
```

Ordem das fases: Encaixotar → Apartamento novo (planta + móveis) → Caminhão (caixas com medidas + móveis com transport = truck) → Desencaixotar.

### Arquivos públicos do Novo lar (JSON v2)

Use `format: "nossa-mudanca/plan"` para a planta, `nossa-mudanca/model` para um modelo e `nossa-mudanca/home` para a planta com seus modelos. No topo: `format`, `version: 2` e `units: "meters"` (única unidade aceita; padrão se omitida). No pacote, `plan` e cada definição de `models` contêm apenas o corpo, sem repetir o cabeçalho.

- Planta mínima: `name` e ao menos um cômodo em `rooms`, com `id`, `name`, `width`, `depth`. O padrão é `kind: "living"` e canto `(0, 0)`. `furniture` e `models` omitidos equivalem a `[]`.
- Móvel: `id`, `name`, `dimensions: {width, depth, height}` em metros. Centro no plano (`x,z`) e `rotationDegrees` começam em zero; `kind` é `furniture`, `transport` é `none`. `roomId` referencia um cômodo. Em modelos, use `defaultDimensions` com os mesmos três campos.
- O cômodo contém `walls`, `openings` e `fixtures`. Vãos referenciam uma parede do próprio cômodo. Para churrasqueira, use `kind: "barbecue"`. `publishedAreaSquareMeters` é área em m², `exteriorEdges` contém segmentos externos. Prefira IDs estáveis (`living-room`, `sofa-1`); renomear não muda IDs.
- Peças procedurais usam coordenadas locais, Y para cima; o visualizador escala o conjunto para as dimensões do móvel. `weightKg` é massa em quilogramas. A interface pode mostrar centímetros; não escreva cm nos campos de comprimento.
- `detectHomeImport` seleciona pelo cabeçalho. Planos/modelos avulsos antigos e pacotes v1 continuam aceitos; não há escrita no Firestore na leitura. O backup pré-substituição usa v1 para guardar inclusive configurações históricas que a exportação pública não carrega. Não compartilhe esse backup como arquivo público.

### Arquitetura da planta persistida (`Room`, armazenamento v1)

Tudo em metros. `outline` usa vértices `{x,y}` no plano absoluto; sem ele vale o retângulo do cômodo.
Os campos abaixo são opcionais, e plantas antigas com segmentos `{a,b}` continuam legíveis.

| Campo | Contrato |
| --- | --- |
| `walls[]` | `{id?,a,b,thickness?,height?,kind?,railing?}`. `a`/`b` são os extremos da linha central; a espessura padrão é `0.12`. `kind` é `full` (padrão), `half` (mureta) ou `railing` (guarda-corpo). Sem `walls` usa o contorno, salvo se houver `wallFootprints`; `walls: []` desliga os segmentos. |
| `openings[]` | `{wallId,type,offset,width,height,sill}`. `wallId` deve ser o ID único de uma parede maciça do mesmo cômodo; `type` é `door` ou `window`. `offset` mede de `a` ao início do vão, e `sill` é a altura da sua base, normalmente `0` para portas. O vão tem de caber na largura e na altura da parede. |
| `fixtures[]` | `{id,kind,outline,height,elevation?}`. Polígono absoluto com no mínimo três pontos; `kind` aceita `shaft`, `bbq`, `counter`, `column` ou `other`. A base é relativa ao piso (padrão `0`). São elementos arquitetônicos fixos, não móveis nem carga para transporte. |
| `wallHeight`, `ceilingHeight` | Parede cheia usa `height`, senão `wallHeight` (padrão `2.5`). `half` sem `height` usa metade de `wallHeight`. Em `railing`, `height` é só a base de alvenaria (`0` se omitida); `railing.height` acrescenta a altura da grade (padrão `0.5`), e `railing.postSpacing` é o espaçamento de referência (padrão `1.2`). A face inferior do teto fica em `ceilingHeight` ou `wallHeight`; `null` deixa o cômodo descoberto. |
| `wallFootprints[]` | Pegadas poligonais legadas de alvenaria, preservadas quando presentes. |

Na planta 2D os vãos recebem símbolos; em 3D são cortes de verdade na espessura da parede.
A vista de seção corta as paredes cheias, não reduz a altura real da mureta ou grade.
O guia público em `/docs` contém um exemplo JSON validado para copiar e importar.

## Descarga de caixas no Novo lar

- Em `moves/{moveId}/boxes/{code}`, `destinationRoomId?: string` aponta para um cômodo ativo do plano. Sem destino, usa `plans/apartment.defaultBoxRoomId?` ou a maior sala (`living`); sem sala, o maior cômodo ativo. Referências para cômodos removidos ou desativados usam o padrão nas próximas colocações.
- `placement?: { x, z, y, rotation, roomId, auto, placedAt }`: centro horizontal em metros, `y` é a altura da base em metros (0 = piso), rotação em graus como nos móveis, `roomId` é o cômodo em que foi posicionada e `placedAt` é ISO UTC. O Firestore pode guardar `null` para limpar destino/posição; leituras MCP/WebMCP devolvem os campos quando existem.
- Somente CX soltas com transporte de carga entram na descarga (sem CI, CR ou caixa aninhada). Na primeira abertura, caixas sem posição são agrupadas no destino, até três por coluna, respeitando o contorno do cômodo, paredes, móveis, elementos fixos e outras caixas. Sem medidas válidas, usa 40 × 30 × 55 cm (largura × altura × profundidade). Se não couber, fica sem posição.
- O app grava as posições no próprio documento da caixa em transação. Os objetos de caixa no 2D/3D e na lista usam `cardboard-box`; não são gravados em `furniture` nem incluídos na exportação da planta.
- Mover/girar no 2D ou pelos controles do objeto selecionado no 3D grava `auto: false`. **Reposicionar caixas automáticas** refaz apenas posições automáticas e tenta encaixar as caixas sem posição. O cômodo padrão não altera posições existentes sozinho.
- `boxes_update_box` recebe `destinationRoomId` (ID no plano desta mudança ou `null` para usar o padrão). Mudar o destino limpa a posição automática para recalcular na próxima abertura do Novo lar; não apaga uma posição manual. `boxes_get_box` e `boxes_list_boxes` devolvem destino e posição existentes.

## Áudios da caixa

```text
moves/{moveId}/boxes/{boxCode}/audios/{audioId}
  storagePath, storageGeneration?, downloadUrl?, contentType, durationMs, sizeBytes,
  transcript?: string | null,     # ausente/null = pendente; vazio com autoria IA = sem fala inteligível
  transcribedBy?: 'user' | 'ai', transcribedAt?, transcribedSource?: MediaSource,
  uploadedBy, createdAt, deletedAt?, deletedBy?
```

Storage: `moves/{moveId}/boxes/{boxCode}/audios/{audioId}.{webm|m4a|ogg}` (audio/*; objeto menor que 100 MiB).

### Cache local de fotos e áudios

- O app usa um provedor único no navegador. A chave do Cache Storage é bucket + `storagePath` + `storageGeneration` (geração do conteúdo no Storage; editar descrição, OCR ou transcrição não muda a chave). O próprio upload já coloca o original no cache. Uma troca de conteúdo deve publicar a geração nova com o documento; o app normalmente cria um novo caminho. Não sobrescreva o objeto fora desse fluxo sem atualizar o documento.
- `downloadUrl` é a URL com token do Storage, lida pelo SDK sob as regras de acesso após o envio ou sob demanda para documentos legados. O backfill grava a URL e a geração somente se o documento vivo ainda corresponder à versão lida. Nenhuma regra foi afrouxada: o provedor recebe um documento autorizado da mudança e exige o UID da sessão atual. Tokens não vão no histórico do Assistente nem na chave do cache; URLs externas explícitas do WebMCP continuam no contrato. O token é uma credencial portadora: quem já o copiou ainda pode usá-lo até ele ser revogado no Storage. O cache offline não consegue saber de uma revogação antes da próxima sincronização.
- Galeria, detalhe, fila de fotos/áudios e Assistente (prévia, player e visão) usam os mesmos bytes. Embeddings são textuais: indexam descrição/OCR/transcrição do Firestore, sem baixar binários. O service worker mantém o shell, sem interceptar Storage nem cachear metadados autorizados. Cópias legadas completas do Workbox são reaproveitadas quando o token e o caminho correspondem.
- Sem expiração ou limite de itens no app. Web Locks serializa faltas do mesmo objeto entre abas onde o navegador suporta. Ao confirmar uma troca ou exclusão, as cópias inválidas são descartadas. `/settings/storage` mede fotos e áudios e permite limpar cópias locais sem alterar o Storage. Limpar dados do site, navegação privada, falta de espaço ou descarte pelo navegador podem fazer baixar de novo; o escopo é o perfil/origem deste navegador, não todos os navegadores do aparelho.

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
- `description` (+ `describedBy`, `describedAt`, `describedSource`): o que aparece na foto.
- `extractedText` (+ `extractedBy`, `extractedAt`, `extractedSource`): texto lido na imagem (OCR); string vazia = verificado, sem texto.
Áudios têm `transcript` (+ `transcribedBy`, `transcribedAt`, `transcribedSource`).

Cada `MediaSource` identifica a origem do **campo**: `{ via: "device" | "cloud" | "mcp", model, at }` (data ISO), ou `{ via: "manual", at }`. Se uma transcrição tiver trechos locais e de nuvem, grava `{ via: "mixed", models, at }`. As ferramentas MCP/WebMCP gravam `via: "mcp", model: "mcp"` (o modelo do cliente não é informado). As filas gravam o modelo realmente utilizado; uma edição manual só substitui a procedência do campo editado. Quando a origem não foi gravada e o texto está marcado como feito por IA, a interface exibe MCP como origem legada. O campo `model` legado não permite atribuir um modelo a cada campo da foto.
Pendente = campo ausente ou null.

Com IA ligada, a fila percorre as fotos vivas da mudança compartilhada em qualquer tela do app. **Configurações → IA** mostra o progresso e controla pausas e consentimento. Tenta descrição e OCR pelo Gemini Nano multimodal do Chrome, com JPEG orientado e reduzido (1280 px) no aparelho. Em qualquer aparelho, a ordem no provedor Automático é: Gemini Nano, se está disponível ou pode ser baixado; senão os provedores para os quais o usuário salvou uma chave, nesta ordem: OpenAI (a foto reduzida vai como imagem de entrada à Responses API, no modelo e no tier escolhidos, sem pedir nada além da chave) e Anthropic (imagem na Messages API, com uma ferramenta forçada como saída estruturada); por último o Google AI, só se a pessoa autorizou a análise de fotos na nuvem (Gemini 3.8 Flash via Firebase AI Logic, com App Check). Em aparelho sem Nano, como um celular, a fila usa o provedor com chave direto. Escolher um provedor explicitamente restringe a ordem; selecionar Gemini Nano impede qualquer envio mesmo com a autorização salva. O modelo e o uso (`provider`, `model`, tokens) ficam em `describedSource`/`extractedSource` e em `aiUsage`. Veja [diagnóstico e política de repetição](photo-queue.md).

A transação preenche só os campos ausentes, com `describedBy` / `extractedBy: ai`, os carimbos de tempo e a procedência por campo (`describedSource`/`extractedSource`); não sobrescreve edição do usuário nem reativa mídia removida. Atualiza `aiReview.status` para `pending` e `aiReview.contentChangedAt` na mesma transação. O indicador **Mídia processada** deriva da réplica local de fotos da caixa e de seus itens e dos áudios; ele não marca `aiReview.status` como `validated`. **Itens a revisar** é a reconciliação separada entre as evidências e os itens da caixa. Remover um resultado apaga somente aquele texto e seus metadados de origem, preserva o arquivo e os demais textos, e grava um `reprocessId` novo para descartar tentativas anteriores daquela mídia. A descrição/OCR alteram o texto de origem dos embeddings: o `textHash` é recalculado na próxima varredura. A pausa e a repetição são por dispositivo. A [fila de transcrição](audio-queue.md) é separada e segue a mesma ordem (Nano, provedor com chave, Google AI se o usuário autorizar o fallback de áudio). Como os modelos de chat da OpenAI (gpt-6-luna e família) aceitam só texto e imagem, as gravações usam o modelo de transcrição `gpt-transcribe` (`/v1/audio/transcriptions`, arquivo inteiro de até 24 MB, sem recorte; formatos que o endpoint não aceita viram trechos WAV de 20 s). A Anthropic não aceita áudio: a fila de áudio a pula e segue para o próximo provedor, inclusive quando a Anthropic é o provedor escolhido. Uma transcrição com mais de um modelo grava `via: mixed`. Grava `transcribedBy: ai`, `transcribedAt` e `transcribedSource` e aciona a mesma revisão da caixa e a mesma varredura de embeddings.

Em **Caixas → Limpar textos de IA**, a prévia contabiliza descrições, OCR e transcrições da caixa atual, incluindo fotos de itens vivos. Após confirmar, o app remove apenas os campos com autoria da IA que ainda correspondem à prévia (inclusive resultados vazios como OCR sem texto e áudio sem fala). Textos manuais ou sem autoria conhecida e os arquivos são preservados. As escritas recebem `syncedAt` e renovam o `reprocessId` para as filas na próxima rodada.

## Revisão de itens pela IA

Campos na caixa (moves/{moveId}/boxes/{boxCode}):
- `aiReview`: { status: 'pending' | 'validated', validatedAt?, validatedBy? ('ai'), contentChangedAt }
- Qualquer upload/remoção de foto (caixa ou item) ou áudio, no app ou no MCP, grava `aiReview.status = 'pending'` e `contentChangedAt = now`.
- `boxes_list_pending_review` retorna uma caixa pronta por chamada, com itens, descrições, OCR, transcrições e `hasMore`. Exige que toda mídia viva da caixa esteja processada. `boxCode` restringe a busca; `includeInstructions: false` omite as instruções nas próximas chamadas.
- `boxes_mark_reviewed` grava os itens (1–200, nomes e quantidades finais) e marca a caixa como revisada em uma transação. Preserve os IDs dos itens existentes; omitir um item não o remove. Passe o `expectedContentChangedAt` da evidência (`null` se ausente). Depois da gravação, consulte a próxima caixa se `hasMore` era verdadeiro.
- Caixas sem `aiReview` e com fotos/áudios contam como 'pending'.
- Em **Configurações → IA → Revisões** (`?section=reviews`), `users/{uid}.ai.itemReviewEnabled` ativa a fila (padrão `false`). Ela compartilha a aba líder das outras filas e lê o cache sincronizado ao mudar a réplica. Segue o provedor do chat por padrão; `itemReviewProvider: gemini-nano-local` força inferência no aparelho mesmo com um provedor de chat na nuvem. `itemReviewCloud` (padrão `false`) autoriza enviar itens e textos de mídia, nunca arquivos, e não vale no modo local explícito. O Nano divide evidências longas, valida cada proposta e não grava planos parciais. Só cadastra/corrige itens (não remove automaticamente); o plano e o estado de revisão são gravados juntos, em transação, se a caixa ainda corresponder à versão lida.
- App: ícone de check verde ao lado do nome (lista e detalhe) quando status = 'validated'.

## Caixa dentro de caixa

Campo opcional na caixa: `parentBoxCode?: string | null` — código da caixa mãe (mesma mudança). Só um campo; sem mudança de estrutura.
Não permitir a própria caixa nem ciclos (A dentro de B dentro de A). Remover a caixa mãe não altera as filhas (mostrar o vínculo como "caixa removida").

## Caixa fechada (manual)

Campo na caixa: `closed?: { at, by }` (ausente = aberta). Marcado/desmarcado pelo usuário na aba Detalhes ("Caixa fechada").
- Check verde ao lado do nome = caixa fechada (decisão do usuário), NÃO a revisão da IA.
- Relógio = revisão da IA pendente (aiReview.status = 'pending'); independe de fechada.

## Caixa etiquetada

- `labeledAt` (Timestamp) e `labeledBy` (uid) registram a marcação manual ou a última impressão bem-sucedida da etiqueta de identificação pela PD01, individual ou em lote. Cópias adicionais não duplicam a marcação; reimprimir atualiza o horário. Etiquetas avulsas de FRÁGIL e o diálogo de impressão do navegador não confirmam a impressão da etiqueta de identificação pela PD01.
- `labeledAt` ausente significa sem etiqueta, inclusive em caixas antigas. Em Detalhes, é possível marcar caixas etiquetadas antes da implementação ou desmarcar uma caixa (remove ambos os campos). A gravação inclui `syncedAt` e não altera o estado aberto/fechado.
- Lista e detalhe mostram um ícone de etiqueta independente do fechamento. Os filtros da lista (Dono, Situação, Conteúdo e Etiqueta) têm dois estados cada e o desligado, combinam entre si e são lembrados no aparelho; o de etiqueta alterna entre **Sem etiqueta** e **Etiquetadas**.
- `boxes_get_box` e `boxes_list_boxes` retornam `labeled` (boolean) e `labeledAt` (ISO UTC ou `null`) em MCP e WebMCP.
- `boxes_update_box` recebe `boxCode` ou `boxCodes` (1–100). Atualiza apenas os campos enviados: `labeled: true` grava os dois campos da etiqueta, `false` os remove. Em lote, devolve `updated` (caixas atualizadas) e `errors` (erros por código); as caixas são atualizadas independentemente.

## Contribuidores e ordenação das caixas

- Campo na caixa: `contributors: string[]` (uids). Toda escrita de um usuário na caixa ou dentro dela (criar, editar, item, foto, áudio, fechar), pelo app ou pelo MCP, faz arrayUnion do uid; `updatedAt` é atualizado no mesmo batch. Caixas antigas: derivar de createdBy/uploadedBy/updatedBy na leitura até serem regravadas.
- Nomes vêm de `memberProfiles` da mudança.
- Lista de caixas — ordem: (1) abertas com itens, por `updatedAt` desc; (2) vazias (sem itens), por `updatedAt` desc; (3) fechadas, por `updatedAt` desc.
- Filtros locais da lista (ciclo desligado → A → B → desligado): Dono (Minhas → Dos outros, por `contributors`), Situação (Abertas → Fechadas), Conteúdo (Vazias → Com itens) e Etiqueta (Sem etiqueta → Etiquetadas); mesma ordenação.

## Caixa frágil

Campo na caixa: `fragile?: boolean` (+ opcional `fragileNote?: string`, ex.: "Contém vidro").
- App: toggle "Frágil" na aba Detalhes; ícone de frágil (taça) na lista e no cabeçalho.
- Etiqueta normal da caixa frágil: faixa "FRÁGIL" visível.
- Etiqueta separada de frágil: página inteira com "FRÁGIL" bem grande + ícone de taça + "Cuidado — contém vidro / pode quebrar" (ou fragileNote) + código da caixa pequeno; quantidade própria (padrão 2) impressa junto.
- MCP/WebMCP: `boxes_update_box` aceita `fragile` e `fragileNote`; leituras devolvem os campos.

## Prefixos e troca de código da caixa

O ID do documento continua sendo o código (moves/{moveId}/boxes/{code}).
- Prefixos e sequências independentes por mudança: `CX` (vai no caminhão, padrão), `CR` (vai no carro), `CI` (caixa interna, dentro de outra caixa). Contadores em `moves/{moveId}.boxSequences: { CX, CR, CI }` (migrar `lastBoxSequence` → `boxSequences.CX`).
- Campo `transport: 'truck' | 'car'` (CR = car). Caixa com `parentBoxCode` deve usar `CI`.
- **Trocar código** (`boxes_change_box_code(moveId, boxCode, prefix)`): gera o próximo código do prefixo; copia o doc da caixa e TODAS as subcoleções (items, items/*/photos, photos, audios) para o novo ID (sem mover arquivos do Storage — storagePath continua válido); atualiza referências (parentBoxCode das filhas, planos do caminhão); o doc antigo vira lápide: `deleted: true`, `deletedAt`, `deletedBy`, `renamedTo: novoCódigo`. Na limpeza, documentos das subcoleções antigas e cópias obsoletas no destino também viram lápides (`deleted: true`, `deletedAt`, `deletedBy`, `updatedAt`, `syncedAt`); a réplica local usa essas atualizações para ocultá-los. Não há exclusão física. Links antigos (/caixas/CX-012) redirecionam para o novo código. Operação em lotes/transação com verificação de conflito.
- Sugestão automática: ao marcar "dentro da caixa…", oferecer trocar para CI; ao marcar transporte carro, oferecer CR.
- Caixas internas e de carro normalmente não são etiquetadas (identificação por foto/descrição).
- Implementação única em `packages/app-tools/src/boxCodes.ts` (MCP, WebMCP e app). Estado da troca: no antigo,
  `codeChange: { to, startedAt, by }` enquanto copia; no novo, `renamedFrom` e `codeMigration: { from, state:
  'copying' | 'cleaning' | 'done', startedAt, by, finishedAt? }`. Enquanto `copying`, o novo fica oculto (`deletedAt`);
  a troca final (transação) só acontece se o `updatedAt` do antigo não mudou durante a cópia (senão copia de novo).
  Repetir `boxes_change_box_code` com o mesmo prefixo retoma/conclui; leituras do código antigo apontam o novo (`renamedTo`).
- Caminhão: só entram caixas de primeiro nível (sem `parentBoxCode`), com prefixo CX e `transport` caminhão.

## Conversas privadas do Assistente

```text
users/{uid}/assistantMoves/{moveId}/conversations/{conversationId}
  title: string | null, automaticTitle: string | null, createdAt, updatedAt,
  deletedAt: timestamp | null, deletedBy?: uid, importing: boolean
  # uid/moveId no caminho; assistantMoves/{moveId} não precisa de documento próprio.

users/{uid}/assistantMoves/{moveId}/conversations/{conversationId}/records/{fragmentId}
  kind: 'entry' | 'message', turn, position, part, total, payload: string (JSON fragmentado)
  # Em entry de usuário, tokenUsage? guarda totais do turno (entrada, saída, cache, estimativa).
```

- Somente o dono do histórico que ainda está em `moves/{moveId}.members` pode listar, ler ou escrever.
  Outros membros não têm acesso aos títulos nem aos registros. Excluir grava `deletedAt` e `deletedBy`,
  retém os registros e bloqueia acesso a eles e reativação pelo cliente. Não há TTL nem remoção física.
- `/assistant` começa com um rascunho. O primeiro envio salva pergunta e título automático (até 100
  caracteres), antes de aguardar a IA; **Nova conversa** cria outro ID sem alterar a anterior.
  `/assistant/:conversationId` reabre na mudança ativa. Renomear substitui o título exibido.
- Entradas da interface (inclusive tools) são persistidas conforme as respostas/atividades são concluídas;
  `message` guarda o transcript de rodadas bem-sucedidas para continuação. Cada registro é ordenado pelo
  turno (início + ID único) e posição; fragmentos de até 96 mil unidades UTF-16 evitam o teto de 1 MiB
  por documento e preservam payloads JSON aninhados. O payload não é indexado.
- O SDK Firestore usa o cache persistente do app para leitura offline de conversas já carregadas e fila
  de gravação. Alterações pendentes sincronizam ao reconectar; a geração ainda depende do provedor.
- Ao conectar, o histórico legado em IndexedDB (`uid__moveId`) migra para um ID derivado do hash do
  snapshot, sem sobrescrever conversas de outros aparelhos. A cópia fica oculta com `importing` até
  o servidor confirmar os registros; só então a cópia antiga é apagada do cache legado.
- Para validar privacidade, migração e fila offline com o emulador existente: `FIRESTORE_EMULATOR_HOST=127.0.0.1:2303 pnpm test -- conversationRepository.emulator.test.ts`.

## IA por usuário, consumo e embeddings no aparelho (implementado)

```text
users/{uid}
  ai: { enabled: boolean,                 # interruptor "Serviços de IA"
        onDeviceEmbeddings: boolean,      # "Busca inteligente no aparelho" (só vale com enabled)
        textProvider: 'auto'|'gemini-nano-local'|'google-ai-studio'|'openai'|'anthropic',
        # A chave do usuário não pertence ao perfil: fica em users/{uid}/private/openai (abaixo).
        photoCloudFallback?: boolean,      # padrão false; consente envio de fotos pendentes ao Google AI
        audioCloudFallback?: boolean,      # padrão false; consente envio de trechos de gravações ao Google AI
        updatedAt }

users/{uid}/private/openai                              # só o próprio uid lê e escreve; fora das regras genéricas de users/{uid}/*
  apiKey (ausente quando deleted), tier: 'flex'|'default', model?: string (até 100 caracteres), deleted: boolean, updatedAt, syncedAt
  # model é o modelo escolhido em Configurações → IA → Geral e vale para o chat, as revisões e a fila de fotos.
  # Ausente = o Luna mais recente que a lista de modelos da API (GET /v1/models) mostra para a chave; sem lista, gpt-6-luna.
  # Remover a chave troca o documento por { tier, model?, deleted: true, ... } e preserva a escolha do modelo.

users/{uid}/private/anthropic                           # mesmo serviço genérico (credentialAccountService) e as mesmas regras do OpenAI, sem `tier`
  apiKey (ausente quando deleted), model?: string (até 100 caracteres), deleted: boolean, updatedAt, syncedAt
  # Chamada direta do navegador (api.anthropic.com/v1/messages) com `anthropic-dangerous-direct-browser-access: true`, cache de prompt automático (`cache_control` no topo do pedido) e tool use com o mesmo contrato de tools do chat.
  # model ausente = o Haiku mais recente que GET /v1/models mostra para a chave; sem lista, claude-haiku-5-5.
  # Organizações com retenção zero de dados ou chave de criptografia própria recusam chamadas diretas do navegador (401 "CORS requests are not allowed").

users/{uid}/aiUsage/{YYYY-MM}__{provider}__{model}     # agregado mensal, só FieldValue.increment
  period, provider, model, kind: 'embedding'|'generate'|'transcription',
  requests, inputTokens, cachedInputTokens?, outputTokens?, audioSeconds?, estimatedRequests?, embeddingTokens (kind embedding), updatedAt
  # audioSeconds: duração faturada por modelos de transcrição que não informam tokens (OpenAI gpt-transcribe).
  # cachedInputTokens é subconjunto de inputTokens; o provedor o reporta para cálculo de desconto.
  # embedding local: provider 'local', model 'embeddinggemma-300m'; requests = trechos/consultas embedados,
  # tokens = contagem real do tokenizer. O aparelho soma em memória e grava a cada ~20 s.
  # geração local (chat e OCR): provider gemini-nano-local, model gemini-nano, kind generate.
  # Conta as gerações locais concluídas, incluindo OCR e cada trecho de áudio, mesmo em resultados mistos. Usa `measureInputUsage`/`inputUsage` (ou os nomes legados de contexto) quando disponíveis; marca `estimatedRequests` nas chamadas com estimativa de entrada ou saída. Na falta de medição, usa heurísticas para texto (~4 caracteres/token), imagem (256 tokens) e áudio (25 tokens/s).

moves/{moveId}/embeddings/{entity}__{id}__{chunk}       # índice vetorial compartilhado da mudança
  entity: 'box'|'item'|'photo'|'audio'|'furniture', path (doc de origem), boxCode (vazio para móvel), itemId? (item e foto de item),
  chunk, textHash, text (trecho embedado), model: 'embeddinggemma-300m', dims: 512,
  vector: number[] (512, normalizado), updatedAt
  # id = código da caixa, ID do doc (item/foto/áudio) ou ID do móvel (URL-encoded no índice)
```

Rules: perfil, preferências e consumo em `users/{uid}` são privados (leitura/escrita só pelo próprio uid).
O embedding local é contado no aparelho; consumo de provedores pagos deve ser gravado pelo backend.
`embeddings` segue os members da mudança. O histórico do Assistente também exige vínculo com a mudança.

Embeddings no aparelho (hosting/src/modules/assistant/features/embeddings):
- Modelo aberto EmbeddingGemma 300M (`onnx-community/embeddinggemma-300m-ONNX`, q4, ~230 MB com tokenizer) via
  transformers.js num Web Worker; WebGPU com fallback WASM; baixado uma vez (Cache Storage `transformers-cache`)
  e só após confirmação no aparelho (consentimento local, não sincroniza) e com a IA ligada.
- Prefixos: documento `title: none | text: …`; consulta `task: search result | query: …`. Saída 768 → 512 (MRL)
  e renormalizada. Trechos de ~400 tokens com ~50 de sobreposição (estimativa 1,3 token/palavra).
- Texto: caixa = código · nome · categoria · nota frágil; item = quantidade × nome. descrição; foto = descrição +
  texto extraído; áudio = transcrição; móvel = nome · tipo · dimensões em cm · cômodo · transporte · modelo.
  Móveis vivos vêm de `moves/{moveId}/plans/apartment`. Entidades sem texto não geram vetor.
- textHash = hash(modelo | dims | texto com prefixo): trocar modelo/dimensão refaz o índice.
- Fila (ao abrir o app e quando muda a réplica local, em requestIdleCallback): lê as entidades do cache do
  Firestore, compara com o índice e embeda só o que falta/mudou, em lotes de 4; mesmo texto em outro caminho
  (troca de código) só regrava o vetor. Só uma réplica completa pode indicar vetores órfãos. Pausar/retomar é
  por aparelho; "Reindexar tudo" força todos usando a mesma réplica.
  Qualquer aparelho grava; os outros reaproveitam. Escritas não esperam o servidor (funciona offline).
- Busca: listas de caixas e móveis têm rankings separados em "Resultados por significado" — embed da consulta
  no aparelho e cosseno local sobre os vetores em cache (melhor trecho por entidade, corte 0,3, até 8).
  A lista de móveis também filtra por texto sem IA. `home_get_plan` e `home_search_furniture(moveId, query)`
  devolvem `roomName` e `dimensions: { width, depth, height }` em metros (não há mais `dimensionsCm`; a busca textual ainda entende medidas em cm). A ferramenta usa a mesma
  busca textual nos dois transportes; no navegador, quando não há resultado textual, o assistente pode
  consultar o índice consentido para a mudança atual, devolvendo os dados atuais da planta.

## Proposta original: IA por usuário e consumo de tokens (parcialmente implementada acima)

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

Esta proposta não substitui as regras implementadas acima. Consumo pago e logs detalhados deverão ser escritos só pelo backend (Admin SDK).
Provedor trocável: interface única no backend (Genkit/AI SDK) que recebe a tarefa e devolve texto + uso normalizado; o registro de uso fica num único ponto.
Embeddings: OpenAI `text-embedding-3-*`, Gemini `gemini-embedding-001` (texto, até 3072 dims com redução para 768/1536) ou Qwen3-Embedding aberto; imagens poderiam usar CLIP/SigLIP. O produto usa EmbeddingGemma, sem inferência em nuvem para embeddings.

## Planejamento 3D: modelos, materiais e transporte dos móveis

- Móvel (furniture no plano do apartamento): `transport: 'none'|'truck'|'car'` (valor explícito prevalece; legado `goesInTruck: true` → `'truck'`, falso ou ausente → `'none'`), `modelId?`, `materialId?` e `materialOverrides?: { [slot]: materialId }`. Por slot, prevalece a substituição individual, depois o material geral, depois o padrão do catálogo. Sem modelo = caixa (paralelepípedo) com as dimensões do item, opcionalmente com material. As DIMENSÕES do item são a verdade: o modelo é escalado para caber nelas; remover o modelo nunca quebra o plano.
- Materiais e modelos seguem o contrato versionado abaixo. A coleção pública `catalog` e seu seed foram desativados; o catálogo de exemplo foi removido do Firestore e do Storage.
- Caminhão: só móveis com `transport: 'truck'` e caixas CX de primeiro nível destinadas ao caminhão entram no cálculo. Móveis `car` e caixas CR de primeiro nível têm área, contagem e volume próprios (não representam capacidade do carro).
- `home_upsert_furniture` (MCP/WebMCP) recebem `transport`, `modelId` e `materialId`; `home_get_plan` devolve o móvel no formato v2 (`dimensions`, `rotationDegrees`). Na entrada, `w`/`d`/`h` e `rotation` continuam aceitos como legado. Atualizações aceitam `null` para limpar modelo, material geral ou materiais por slot. Adições sem destino explícito usam `'truck'`.
- Visualizador 3D único (DS `@design/viewer3d`): tela cheia, órbita/zoom/pan, alternâncias (nomes, dimensões, nomes das áreas), qualidade (rápido / realista / ray tracing progressivo), destaque ao passar o mouse; o conteúdo vem de um ViewModel por tela (apartamento, caminhão).

## Materiais, modelos e importação (revisão de 30/11 — substitui o catálogo de materiais no Firestore)

- **Materiais = código**, não banco: registro versionado em `packages/materials` (TS, usado por app, MCP e docs) + assets de textura em `hosting/public/materials/**` (vão para o git). Inclui vidros, madeiras, plástico bolha translúcido, papelão, tecidos e metais (pisos fora).
  - Tipos: `textured` (mapas: albedo/normal/roughness…) e `tintable` (cor escolhível + parâmetros PBR; pode ter textura base, ex. plástico bolha com cor). Campos PBR: color, roughness, metalness, transmission, ior (exposto como `indexOfRefraction`), thickness (exposto como `thicknessMeters`), clearcoat, opacity… (o que o ray tracing usa).
  - Prévia de material: esfera, cubo, cone/pirâmide e toro sobre um domo selecionável.
- **Modelos**: sem modelos padrão de exemplo, exceto **Caixa** (papelão `tintable` + fita), usada para caixas no apartamento e no caminhão. Modelos da mudança: `moves/{moveId}/models/{modelId}`, onde o ID é o nome normalizado ao criar (minúsculas, sem acentos, palavras separadas por hífen). O móvel guarda apenas `modelId`; `cardboard-box` é reservado ao modelo padrão. Um modelo contém `parts` procedurais ou `file` relativo a `moves/{moveId}/models/**` no Storage. Só membros da mudança podem ler e escrever; todo modelo referencia materiais do registro (`materialId` + cor opcional se tintable). Lista de modelos separada: "Padrão" (só Caixa por enquanto) e "Desta mudança".
- **Plano/objetos**: o plano guarda os cômodos, incluindo `wallHeight` e `ceilingHeight` opcionais em metros (`null` = sem teto), e os objetos em `furniture`. `modelId` é opcional; sem um modelo resolvível, o objeto continua como bloco. O app não inclui uma planta pré-configurada.
- **Pacote Novo lar**: JSON `{ format: "nossa-mudanca/home", version: 2, units: "meters", plan, models }` (v1 continua legível), gerado por `createHomeFile` e validado por `homeFileSchema` em `planner-core`. `plan` usa o formato portátil (ver abaixo); `models` contém definições com `id` opcional (na ausência, usa o slug do nome), `defaultDimensions: { width, depth, height }` e, para modelos GLB portáveis, `glbBase64`. Materiais são referenciados por ID e não são duplicados no pacote. No `/home`, importe o pacote ou selecione uma pasta com JSONs de planta e modelos. Confira a prévia; o app grava os modelos antes da planta e baixa backup antes de substituir uma planta existente. **Exportar pacote** baixa a planta com os modelos da mudança.
- **Viewer3D**: domos Natureza (céu + grama, chão de grama) e Urbano (camadas de prédios nos 4 lados, efeito parallax); modos de parede (inteira, meia parede, sem paredes) e teto; barra de controles compacta com ícones.
- **MCP**: `home_list_materials` e `home_get_material` consultam o registro de materiais; `home_list_models`, `home_upsert_model` (por slug; embutidos protegidos) recebem `moveId` e exigem associação à mudança. As ferramentas têm paridade front/back.

## Contrato público v2 (arquivos portáteis e ferramentas MCP/WebMCP)

Os arquivos exportados/importados e as ferramentas `home_*` falam o mesmo vocabulário; o Firestore mantém o formato interno (`w/d/h`, `rotation`, `defaultDims`, `ior`) e a conversão fica em `packages/planner-core/src/import/portable.ts` (`encodeFurniture`, `encodeModelDefinition`, `encodeRoom`) e `encodeMaterial` (`packages/materials`).

| Entidade | Público (v2) | Interno / legado |
| --- | --- | --- |
| Arquivos | `format` (`nossa-mudanca/plan`, `/model`, `/home`), `version: 2`, `units: "meters"` | v1 sem `units` (leitura) |
| Móvel | `dimensions: { width, depth, height }` (m), `rotationDegrees` | `w`, `d`, `h`, `rotation` |
| Modelo | `defaultDimensions: { width, depth, height }` (m) | `defaultDims: { w, d, h }` |
| Cômodo | `publishedAreaSquareMeters`, `exteriorEdges`, fixture `barbecue` | `publishedArea`, `externalFaces`, `bbq` |
| Material (`home_list_materials`/`home_get_material`) | `indexOfRefraction`, `thicknessMeters`, `maps: { color, normal, roughness }` | `ior`, `thickness`, `maps.map/normalMap/roughnessMap` |

- Entrada das ferramentas aceita os dois formatos (`dimensions` ou `w/d/h`; `rotationDegrees` ou `rotation`; `defaultDimensions` ou `defaultDims`; `materialOverrides` como objeto `{ slot: materialId }` ou lista `[{ slot, materialId }]`). Se ambos vierem, o formato novo prevalece. `home_upsert_furniture` sem `id` exige nome e três medidas; com `id`, `dimensions` aceita qualquer subconjunto de eixos. `home_upsert_room` usa `id` para editar ou, sem ele, cria com nome, tipo, posição e dimensões.
- Saída das ferramentas (`home_get_plan`, `home_search_furniture`, `home_add/update_furniture`, `home_list/create/update_model`, materiais) só usa o formato novo. `home_get_plan` é um resumo: cômodos sem geometria detalhada (sem `hasOutline`, `source`, `updatedAt`, `updatedBy`; área publicada vira `publishedAreaSquareMeters`).
- Arquivos públicos nunca contêm estado do cálculo de piso, proveniência (`source`), auditoria do Firestore nem campos legados. Exemplos da página `/docs` são gerados por `createPlanFile`/`createHomeFile`/`createModelFile` e validados em `planner-docs/examples.test.ts`.
