# Modelo de dados (contrato entre app e MCP)

Tudo pertence a uma mudança. Acesso: somente uids em `members` (ver firestore.rules / storage.rules).

```text
moves/{moveId}
  name, members: string[], memberProfiles: { [uid]: { name, photoURL? } },
  createdBy, createdAt, lastBoxSequence,
  origin?: { address?, scheduledAt? }, destination?: { address?, scheduledAt? }

moves/{moveId}/boxes/{boxCode}            # boxCode = "CX-001"
  code, category?, dimensions?: { widthCm, heightCm, depthCm },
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
