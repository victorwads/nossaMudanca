# Modelo de dados (contrato entre app e MCP)

Tudo pertence a uma mudança. Acesso: somente uids em `members` (ver firestore.rules / storage.rules).

```text
moves/{moveId}
  name, members: string[], memberProfiles: { [uid]: { name, photoURL? } },
  createdBy, createdAt, lastBoxSequence,
  origin?: { address?, scheduledAt? }, destination?: { address?, scheduledAt? }

moves/{moveId}/boxes/{boxCode}            # boxCode = "CX-001"
  code, name?,                            # nome livre ("Panelas"); o código CX-NNN não muda
  category?, dimensions?: { widthCm, heightCm, depthCm },
  itemCount, photoCount, createdAt, updatedAt, updatedBy

moves/{moveId}/boxes/{boxCode}/items/{itemId}
  name, quantity, description?, photoCount, createdAt, updatedAt, updatedBy

moves/{moveId}/boxes/{boxCode}/photos/{photoId}            # fotos soltas da caixa
moves/{moveId}/boxes/{boxCode}/items/{itemId}/photos/{photoId}   # fotos do item
  storagePath, contentType, width?, height?,
  description?: string | null,    # vazio = pendente de descrição (IA via MCP)
  describedBy?: 'user' | 'ai', describedAt?,
  uploadedBy, createdAt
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
