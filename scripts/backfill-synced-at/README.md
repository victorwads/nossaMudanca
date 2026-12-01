# Backfill de `syncedAt`

Execute da raiz do repositório com Node 24 e `pnpm install`. O modo padrão é somente leitura; **só `--apply` grava**.

```sh
# No Docker firebase que já está rodando:
node scripts/backfill-synced-at/run.mts --project nossamudanca --emulator 127.0.0.1:2303 --dry-run
node scripts/backfill-synced-at/run.mts --project nossamudanca --emulator 127.0.0.1:2303 --apply
node scripts/backfill-synced-at/run.mts --project nossamudanca --emulator 127.0.0.1:2303 --verify
```

Para produção, use credenciais ADC com acesso IAM ao Firestore (por exemplo, `gcloud auth application-default login` ou um arquivo `authorized_user` do Firebase CLI via `GOOGLE_APPLICATION_CREDENTIALS`). Nunca versione credenciais. Confirme que `FIRESTORE_EMULATOR_HOST` não está definido.

```sh
node scripts/backfill-synced-at/run.mts --project nossamudanca --dry-run
# Somente após confirmar que o código de todos os escritores e as regras de syncedAt estão publicados:
node scripts/backfill-synced-at/run.mts --project nossamudanca --apply
node scripts/backfill-synced-at/run.mts --project nossamudanca --verify
```

- O script grava **apenas** `syncedAt: FieldValue.serverTimestamp()`; não altera `updatedAt`, dados de negócio ou o marcador de ativação do delta. Documentos excluídos logicamente e descendentes de pais inexistentes também são elegíveis.
- Lotes de até 400 escritas, com retentativa exponencial. A versão lida é precondição de cada escrita: se outro escritor alterar ou apagar um documento, o script relê o lote e recalcula os candidatos. Se houver erro persistente, os lotes confirmados permanecem gravados; execute novamente sem `--force`.
- Qualquer `syncedAt` existente é preservado por padrão, incluindo valores inválidos. `--verify` é somente leitura e sai com código 1 se houver campo faltante ou com tipo diferente de `Timestamp`. `--force` seleciona **todos** os documentos do escopo, inclusive os válidos, e só grava se combinado com `--apply`.
- As contagens da tabela refletem o que foi observado durante a varredura; `gravados` conta as escritas confirmadas diretamente pelo script. Verifique novamente após aplicar e só então ative o cursor delta.
- Cada passada lê os documentos em escopo e eventuais homônimos de collection group; consultas vazias contam pelo menos uma leitura. Cada atualização consome uma escrita e pode gerar releituras para clientes com listeners ativos. Consulte a [tarifa do Firestore Standard](https://cloud.google.com/firestore/pricing) para a região do banco e considere a cota diária. A projeção de `syncedAt` evita transferir o conteúdo dos documentos, mas não elimina a cobrança de leitura.
