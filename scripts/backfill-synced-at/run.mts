import { setTimeout as delay } from "node:timers/promises";
import { parseArgs } from "node:util";
import { deleteApp, initializeApp } from "firebase-admin/app";
import {
  FieldPath, FieldValue, getFirestore, Timestamp,
  type DocumentSnapshot, type Firestore, type QueryDocumentSnapshot,
} from "firebase-admin/firestore";

const field = "syncedAt";
const pageSize = 400;
const batchSize = 400;
const maxAttempts = 6;

const targets = [
  "moves",
  "moves/*/boxes",
  "moves/*/boxes/*/items",
  "moves/*/boxes/*/photos",
  "moves/*/boxes/*/items/*/photos",
  "moves/*/boxes/*/audios",
  "moves/*/plans",
  "moves/*/models",
  "moves/*/embeddings",
  "users",
  "users/*/aiUsage",
  "users/*/assistantMoves/*/conversations",
  "users/*/assistantMoves/*/conversations/*/records",
] as const;

function collectionPattern(documentPath: string) {
  return documentPath.split("/").map((part, i) => i % 2 ? "*" : part).slice(0, -1).join("/");
}

function status(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
}

async function withRetry<T>(label: string, request: () => Promise<T>): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await request();
    } catch (error) {
      // DEADLINE_EXCEEDED, RESOURCE_EXHAUSTED, ABORTED, INTERNAL, UNAVAILABLE.
      if (![4, 8, 10, 13, 14].some((code) => code === status(error)) || attempt >= maxAttempts) throw error;
      console.warn(`${label}: falha temporária (${status(error)}), tentativa ${attempt + 1}/${maxAttempts}`);
      await delay(250 * 2 ** (attempt - 1) + Math.random() * 250);
    }
  }
}

function needsWrite(doc: DocumentSnapshot, force: boolean) {
  return doc.exists && (force || doc.get(field) === undefined);
}

const usage = "node scripts/backfill-synced-at/run.mts --project ID [--emulator HOST:PORT] [--dry-run | --apply | --verify] [--force]";
const { values: options } = parseArgs({ options: {
  project: { type: "string" }, emulator: { type: "string" },
  "dry-run": { type: "boolean" }, apply: { type: "boolean" },
  verify: { type: "boolean" }, force: { type: "boolean" }, help: { type: "boolean" },
} });

async function run(db: Firestore, apply: boolean, force: boolean, verify: boolean) {
  const stats = new Map<string, { lidos: number; faltantes: number; invalidos: number; candidatos: number; gravados: number }>();
  for (const target of targets) stats.set(target, { lidos: 0, faltantes: 0, invalidos: 0, candidatos: 0, gravados: 0 });
  const totals = { leiturasEstimadas: 0, consultasVazias: 0, foraDoEscopo: 0, mudaramOuSumiram: 0, lotesGravados: 0 };
  const pending: DocumentSnapshot[] = [];

  async function flush() {
    let candidates = pending.splice(0);
    for (let attempt = 1; candidates.length; attempt++) {
      const batch = db.batch();
      // Impede sobrescrever um syncedAt definido desde a consulta e não recria docs apagados.
      for (const doc of candidates) {
        batch.update(doc.ref, { [field]: FieldValue.serverTimestamp() }, { lastUpdateTime: doc.updateTime! });
      }
      try {
        await withRetry("Commit do lote", () => batch.commit());
      } catch (error) {
        // NOT_FOUND ou FAILED_PRECONDITION: relê o lote para reaplicar somente a quem ainda precisa.
        if ((status(error) !== 5 && status(error) !== 9) || attempt >= maxAttempts) throw error;
        console.warn(`Conflito no lote de ${candidates.length}; relendo antes de repetir (${attempt}/${maxAttempts - 1}).`);
        const refreshed = await withRetry("Releitura do lote", () => db.getAll(
          ...candidates.map((doc) => doc.ref), { fieldMask: [field] },
        ));
        totals.leiturasEstimadas += refreshed.length;
        candidates = refreshed.filter((doc) => needsWrite(doc, force));
        totals.mudaramOuSumiram += refreshed.length - candidates.length;
        continue;
      }
      for (const doc of candidates) stats.get(collectionPattern(doc.ref.path))!.gravados++;
      totals.lotesGravados++;
      break;
    }
  }

  const roots = new Set(targets.filter((path) => !path.includes("/")));
  const groups = new Set(targets.filter((path) => path.includes("/")).map((path) => path.split("/").at(-1)!));
  try {
    // Grupos cobrem também filhos de documentos-pai ausentes. A allowlist exata exclui homônimos.
    for (const source of [...Array.from(roots, (id) => db.collection(id)), ...Array.from(groups, (id) => db.collectionGroup(id))]) {
      // Projeção não reduz o número de leituras cobradas, mas não baixa o conteúdo dos documentos.
      const page = source.select(field).orderBy(FieldPath.documentId()).limit(pageSize);
      let cursor: QueryDocumentSnapshot | undefined;
      do {
        const result = await withRetry("Consulta de página", () => (cursor ? page.startAfter(cursor) : page).get());
        totals.leiturasEstimadas += Math.max(result.size, 1);
        if (result.empty) totals.consultasVazias++;
        for (const doc of result.docs) {
          const row = stats.get(collectionPattern(doc.ref.path));
          if (!row) {
            totals.foraDoEscopo++;
            continue;
          }
          row.lidos++;
          const stamp = doc.get(field);
          if (stamp === undefined) row.faltantes++;
          else if (!(stamp instanceof Timestamp)) row.invalidos++;
          if (needsWrite(doc, force)) {
            row.candidatos++;
            if (apply) {
              pending.push(doc);
              if (pending.length === batchSize) await flush();
            }
          }
        }
        cursor = result.size === pageSize ? result.docs.at(-1) : undefined;
      } while (cursor);
    }
    if (apply) await flush();
  } finally {
    console.table(Object.fromEntries(stats));
    console.log(JSON.stringify(totals));
  }
  if (verify && [...stats.values()].some((row) => row.faltantes || row.invalidos)) process.exitCode = 1;
}

async function main() {
  if (options.help) {
    console.log(usage);
    return;
  }
  const { project, emulator, apply = false, force = false, verify = false } = options;
  if (!project || !/^[a-z][a-z0-9-]+$/.test(project)) throw new Error(`Informe --project. ${usage}`);
  if ((apply && (options["dry-run"] || verify)) || (verify && force)) throw new Error(usage);
  const host = emulator ?? process.env.FIRESTORE_EMULATOR_HOST;
  if (host !== undefined) {
    if (!/^([[0-9a-f:]+]|[a-z0-9.-]+):[0-9]+$/i.test(host)) throw new Error("Emulador deve ser HOST:PORT, sem protocolo.");
    process.env.FIRESTORE_EMULATOR_HOST = host;
  }
  console.log(`Projeto: ${project} | ${host ? `emulador ${host}` : "Firestore remoto (produção)"} | ${apply ? "ESCRITA" : verify ? "VERIFICAÇÃO" : "DRY-RUN"}${force ? " --force" : ""}`);
  const app = initializeApp({ projectId: project });
  const db = getFirestore(app);
  try {
    await run(db, apply, force, verify);
  } finally {
    await db.terminate();
    await deleteApp(app);
  }
}

await main().catch((error: unknown) => {
  console.error(`Backfill interrompido: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
});
