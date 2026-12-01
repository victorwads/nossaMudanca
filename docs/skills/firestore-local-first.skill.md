---
name: firestore-local-first
description: Leituras locais e sincronização incremental no Firestore da Nossa Mudança.
---

# Firestore local-first

## Contrato

1. No navegador, use `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` em `hosting/src/shared/config/firebase.ts`. A persistência do SDK guarda documentos e escritas pendentes no IndexedDB e coordena abas; não é uma barreira entre contas. Só mostre cache de um escopo protegido depois de identificar o usuário e reconhecer que ele já teve acesso. Revogação offline não pode ser conhecida até reconectar; para um dispositivo compartilhado, não presuma que logout apaga o cache.
2. Na infra compartilhada, mantenha um listener por coleção/escopo de autorização, não um por tela, fila, filtro ou render. Para filtrar, ordenar, procurar ou revarrer uma fila, leia a visão local com `getDocsFromCache`. Exemplo: `await readLocalCollection(collection(db, "moves", moveId, "boxes"))`; as filas de fotos, áudios e embeddings devem compartilhar as mesmas coleções. A primeira carga online preenche o cache antes de retornar um resultado que pareça ausente. Cache vazio não prova coleção vazia. Para cascatas, ignore descendentes de ancestrais excluídos.
3. A réplica usa `syncedAt: serverTimestamp()` em app e MCP, mantendo `updatedAt` como data de negócio (há datas ISO em documentos legados, que não são um cursor seguro). Após backfill confirmado e `firestoreSync/v1.ready`, sincronize `where("syncedAt", ">", afterCursor(lastSyncedAt))`. O checkpoint por projeto/usuário/coleção só avança após snapshot confirmado e sem pendências; recua 1 segundo para não perder empates e mescla por ID. Se o cache não contiver todos os IDs confirmados, refaça o bootstrap. O target delta só traz alterações; a UI usa a visão completa do cache. A query de mudanças do usuário mantém target completo, pois remover um membro faz o documento deixar de corresponder ao filtro de autorização.
4. No mesmo commit de negócio, grave `updatedAt` e `...syncStamp()` e, para exclusões, `deleted: true` e os campos existentes `deletedAt`/`deletedBy`. Não filtre lápides na consulta de sincronização; filtre na leitura de domínio. Um `deleteDoc` não pode ser visto por um cliente que ficou offline com cursor explícito. Para mudar código de caixa, preserve lápide/`renamedTo` e snapshots críticos da migração no servidor. Transações de integridade (sequência de caixas, contadores, proteção de escrita humana) continuam lendo online; não use dados possivelmente antigos para autorizar ou decidir um conflito de escrita. O MCP Admin continua online e deve limitar o fan-out conforme o filtro pedido.
5. Para conversas, preserve o escopo `users/{uid}/assistantMoves/{moveId}` e as regras independentes dos fragmentos; não use `collectionGroup` para atravessar ACLs. Revogar ou excluir não é motivo para baixar todos os registros. Consulte o README do SDK e as regras antes de ativar novo target.

## O que custa

- `getDocsFromCache`/`getDocFromCache` e eventos puramente locais não consultam o backend, logo não geram leituras cobradas. Já `getDocs`/`getDoc` normais tentam obter dados atuais do servidor; persistência ativada não converte chamadas em cache-only.
- Listener: carga inicial e documentos adicionados/atualizados, ou removidos do resultado por mudança no documento, contam leituras; a remoção física em si não conta uma leitura do listener. Índices, consultas vazias (mínimo de uma leitura) e leituras dependentes de Security Rules podem ser cobrados. Um tombstone entregue ao cliente é uma atualização e conta uma leitura.
- Com persistência, se o listener fica desconectado **por mais de 30 minutos**, a cobrança é como se fosse uma nova consulta. Sem persistência, isso vale a cada desconexão/reconexão. Resume token é mecanismo de recuperação, não garantia de cobrança zero nem API pública do SDK web. Uma nova consulta realmente restrita por timestamp pode limitar a releitura, mas ainda tem cobrança mínima e de regras.

## Evidência inicial

O Cloud Monitoring (`firestore.googleapis.com/document/read_count`) registrou **199.176 leituras em 48 h** no projeto `nossamudanca` (29/11/2026 01:15:45Z a 01/12/2026 01:15:45Z): **188.235 QUERY**, **10.647 LOOKUP**, **294 NOT_FOUND**; pico de **20.891/h**. As séries não têm dimensão de tela/função. Isto mede operações de documentos, não a fatura final.
- Maior suspeito: cada fila de foto/áudio relia todas as caixas a cada 3 min enquanto Configurações IA estivesse aberta (20 passadas/h por fila, mais tentativas); fotos também leem itens e coleções de fotos, áudio lê gravações. Contador zero pule a subcoleção; ausente não significa zero.
- Embeddings: passada de cache a cada 3 min, com varredura remota ao iniciar e depois a cada hora; `onSnapshot` do índice inteiro era outro target. Telas de caixas e mídia repetiam `getDocs` em listas/detalhes. Chat: lista observada, `getDoc` de metadados + `getDocs` de fragmentos por abertura. WebMCP pendências/busca/resumo percorriam a árvore online. Nenhum `collectionGroup` no fluxo de produção; os quatro `onSnapshot` originais eram de efeitos/serviços, sem evidência de recriação em todo render. MCP Admin lê sob demanda, mas as ferramentas de pendências/busca/resumo também fazem fan-out.
- Exemplo ilustrativo: se cada passada de fotos/áudio/embeddings custa 350/100/450 leituras de documentos, eram **9.450/h** para duas filas abertas e embeddings ativos. Após bootstrap compartilhado, as passadas locais custam **0** leituras remotas adicionais; se o inventário receber 30 alterações/h, o listener entrega ~30 leituras/h de documentos, mais regras eventuais, outros fluxos e reconexões. Não é uma previsão do total da produção.

## Publicação segura

1. Publique Hosting e todas as funções gravadoras com `syncStamp()` antes de ligar o delta.
2. Publique as regras que exigem `syncedAt == request.time` e impedem exclusões físicas nas coleções replicadas; abas com código antigo precisam recarregar antes de escrever.
3. Execute e verifique o backfill existente. Só depois crie `firestoreSync/v1` com `{ ready: true }`.

## Fontes oficiais

- [Firebase: persistência offline e cache entre abas](https://firebase.google.com/docs/firestore/manage-data/enable-offline)

- [Firebase JS SDK: `getDocsFromCache`, `getDocFromCache` e `onSnapshot`](https://firebase.google.com/docs/reference/js/firestore_#getdocsfromcache)

- [Firebase: cobrança de leituras e listeners](https://firebase.google.com/docs/firestore/pricing#listening_to_query_results)

- [Google Cloud Firestore RPC: `Target.resume_token` e `TargetChange`](https://cloud.google.com/firestore/docs/reference/rpc/google.firestore.v1#target)

- [Firebase: `serverTimestamp()`](https://firebase.google.com/docs/firestore/manage-data/add-data#server_timestamp)
