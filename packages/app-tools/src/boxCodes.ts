/**
 * Troca do código da caixa (docs/data-model.md, "Prefixos e troca de código da caixa"), igual no
 * backend (Admin SDK) e no front (Firestore Web): os adaptadores só implementam BoxCodeStore.
 *
 * O ID do documento é o código, então trocar o código é copiar a caixa e todas as subcoleções
 * para o novo ID. Etapas (cada uma retomável; repetir a chamada continua de onde parou):
 *  1. reserva (transação): próximo código do prefixo; doc novo criado oculto (deletedAt) com
 *     `codeMigration: { from, state: 'copying' }`; o antigo ganha `codeChange: { to }`.
 *  2. cópia: subcoleções (items, items/{id}/photos, photos, audios) do antigo para o novo; o
 *     que não existe mais no antigo é apagado do novo (cópia idempotente).
 *  3. troca (transação, com verificação de conflito pelo updatedAt do antigo): o novo fica
 *     visível (`state: 'cleaning'`), o antigo vira lápide (`deletedAt`, `renamedTo`), as
 *     filhas e o plano do caminhão passam a apontar para o novo código.
 *  4. limpeza: marca lápides nas subcoleções antigas e marca `state: 'done'`.
 * Arquivos do Storage não mudam de lugar: storagePath continua válido.
 */
import { boxSequencePatch, boxSequencesOf, contributorsOf, isDeleted, isMember, toBox, toolErrors, transportForPrefix, type DocData } from './documents.js';
import { boxCodePrefix, formatBoxCode, type BoxPrefix } from './paths.js';
import type { Box } from './types.js';

export interface StoredDoc {
  id: string;
  data: DocData;
}

export type DocWrite =
  | { kind: 'set'; path: string; data: DocData }
  | { kind: 'update'; path: string; data: DocData }
  | { kind: 'delete'; path: string };

export interface BoxCodeTransaction {
  /** undefined = documento não existe. Todas as leituras antes das escritas. */
  get(path: string): Promise<DocData | undefined>;
  set(path: string, data: DocData): void;
  update(path: string, data: DocData): void;
}

/** O que cada lado (Admin SDK / Web SDK) fornece para a troca de código. */
export interface BoxCodeStore {
  get(path: string): Promise<DocData | undefined>;
  list(collectionPath: string): Promise<StoredDoc[]>;
  /** Documentos da coleção com `field == value`. */
  where(collectionPath: string, field: string, value: string): Promise<StoredDoc[]>;
  /** Grava em lote atômico (até CODE_CHANGE_BATCH escritas por chamada). */
  commit(writes: DocWrite[]): Promise<void>;
  transaction<T>(run: (transaction: BoxCodeTransaction) => Promise<T>): Promise<T>;
  /** Sentinela que remove um campo (deleteField / FieldValue.delete). */
  deleteField(): unknown;
}

export interface ChangeBoxCodeRequest {
  moveId: string;
  boxCode: string;
  prefix: BoxPrefix;
  uid: string;
  now: () => string;
}

/** Escritas por lote (limite do Firestore é 500; folga para as regras). */
export const CODE_CHANGE_BATCH = 200;
/** Tentativas da troca final quando a caixa antiga muda durante a cópia. */
const SWAP_ATTEMPTS = 4;

export type CodeMigrationState = 'copying' | 'cleaning' | 'done';

const boxesPath = (moveId: string) => `moves/${moveId}/boxes`;
const boxPath = (moveId: string, code: string) => `${boxesPath(moveId)}/${code}`;
const truckPath = (moveId: string) => `moves/${moveId}/plans/truck`;
const SUBCOLLECTIONS = ['items', 'photos', 'audios'] as const;
const stringField = (data: DocData | undefined, field: string) =>
  typeof data?.[field] === 'string' && data[field] ? (data[field] as string) : null;
const codeChangeTarget = (data: DocData | undefined) =>
  data?.codeChange && typeof data.codeChange === 'object' ? stringField(data.codeChange as DocData, 'to') : null;

async function chunked(store: BoxCodeStore, writes: DocWrite[]) {
  for (let start = 0; start < writes.length; start += CODE_CHANGE_BATCH)
    await store.commit(writes.slice(start, start + CODE_CHANGE_BATCH));
}

/** Documentos abaixo da caixa, por caminho relativo ("items/a", "items/a/photos/b", "photos/c"). */
async function subtree(store: BoxCodeStore, box: string): Promise<Map<string, DocData>> {
  const found = new Map<string, DocData>();
  await Promise.all(
    SUBCOLLECTIONS.map(async (name) => {
      for (const doc of await store.list(`${box}/${name}`)) {
        found.set(`${name}/${doc.id}`, doc.data);
        if (name !== 'items') continue;
        for (const photo of await store.list(`${box}/items/${doc.id}/photos`))
          found.set(`items/${doc.id}/photos/${photo.id}`, photo.data);
      }
    }),
  );
  return found;
}

/** Referências ao código no plano do caminhão ("box:CX-001", o código e "(CX-001)" em nomes). */
export function renameBoxInTruckPlan(data: DocData | undefined, from: string, to: string): DocData | null {
  if (!data) return null;
  let changed = false;
  const visit = (value: unknown): unknown => {
    if (typeof value === 'string') {
      const next = value === from ? to : value === 'box:' + from ? 'box:' + to : value.split(`(${from})`).join(`(${to})`);
      if (next !== value) changed = true;
      return next;
    }
    if (Array.isArray(value)) return value.map(visit);
    if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype)
      return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, visit(entry)]));
    return value;
  };
  const patch: DocData = {};
  for (const field of ['placements', 'unplaced', 'excluded'] as const) {
    if (data[field] === undefined) continue;
    changed = false;
    const next = visit(data[field]);
    if (changed) patch[field] = next;
  }
  return Object.keys(patch).length ? patch : null;
}

/** Documento da caixa com o novo código (campos do antigo + identidade nova). */
function renamedBoxDocument(old: DocData, from: string, to: string, sequence: number, prefix: BoxPrefix, uid: string, now: string): DocData {
  const { codeChange: _codeChange, deleted: _deleted, deletedAt: _deletedAt, deletedBy: _deletedBy, renamedTo: _renamedTo, ...fields } = old;
  return {
    ...fields,
    code: to,
    sequence,
    // CR = carro, CX = caminhão; CI mantém o transporte da caixa (vai dentro da mãe).
    transport: prefix === 'CI' ? (old.transport === 'car' ? 'car' : 'truck') : transportForPrefix(prefix),
    renamedFrom: from,
    contributors: contributorsOf(old, [uid]),
    updatedAt: now,
    updatedBy: uid,
  };
}

/**
 * Troca o prefixo do código da caixa. Idempotente: repetir com o mesmo prefixo depois de uma
 * falha retoma a troca; depois de concluída, devolve a caixa nova.
 */
export async function changeBoxCode(store: BoxCodeStore, request: ChangeBoxCodeRequest): Promise<Box> {
  const { moveId, boxCode: from, prefix, uid, now } = request;
  const movePath = `moves/${moveId}`;
  const oldPath = boxPath(moveId, from);

  // 1. Reserva (ou descobre a troca já iniciada/concluída).
  const to = await store.transaction(async (transaction) => {
    const move = await transaction.get(movePath);
    if (!move || !isMember(move, uid)) throw toolErrors.moveNotFound();
    const old = await transaction.get(oldPath);
    if (!old) throw toolErrors.boxNotFound(from);
    const pending = stringField(old, 'renamedTo') ?? codeChangeTarget(old);
    if (pending) {
      if (boxCodePrefix(pending) !== prefix)
        throw stringField(old, 'renamedTo') ? toolErrors.boxRenamed(from, pending) : toolErrors.codeChangeInProgress(from, pending);
      return pending;
    }
    if (isDeleted(old)) throw toolErrors.boxNotFound(from);
    if (boxCodePrefix(from) === prefix) throw toolErrors.samePrefix(from);
    let sequence = boxSequencesOf(move)[prefix] + 1;
    // Códigos já usados (removidos, lápides, dados antigos) não são reutilizados.
    while (await transaction.get(boxPath(moveId, formatBoxCode(sequence, prefix)))) sequence += 1;
    const code = formatBoxCode(sequence, prefix);
    const at = now();
    transaction.update(movePath, { ...boxSequencePatch(prefix, sequence), updatedAt: at });
    transaction.set(boxPath(moveId, code), {
      ...renamedBoxDocument(old, from, code, sequence, prefix, uid, at),
      // Oculta (como removida) até a troca final: listas do app e do MCP não a mostram.
      deleted: true,
      deletedAt: at,
      deletedBy: uid,
      codeMigration: { from, state: 'copying', startedAt: at, by: uid },
    });
    transaction.update(oldPath, { codeChange: { to: code, startedAt: at, by: uid }, updatedAt: at });
    return code;
  });
  const newPath = boxPath(moveId, to);

  // 2 e 3. Cópia + troca final; se o antigo mudou durante a cópia, copia de novo.
  for (let attempt = 0; ; attempt += 1) {
    const before = await store.get(oldPath);
    if (stringField(before, 'renamedTo')) break;
    const [source, target] = await Promise.all([subtree(store, oldPath), subtree(store, newPath)]);
    const writes: DocWrite[] = [...source].map(([path, data]) => ({ kind: 'set', path: `${newPath}/${path}`, data: { ...data, updatedAt: now() } }));
    for (const path of target.keys()) if (!source.has(path)) writes.push({ kind: 'update', path: `${newPath}/${path}`, data: { deleted: true, deletedAt: now(), deletedBy: uid, updatedAt: now() } });
    await chunked(store, writes);
    const children = await store.where(boxesPath(moveId), 'parentBoxCode', from);
    const swapped = await store.transaction(async (transaction) => {
      const old = await transaction.get(oldPath);
      const created = await transaction.get(newPath);
      if (!old || !created) throw toolErrors.boxNotFound(from);
      if (stringField(old, 'renamedTo')) return true;
      if (old.updatedAt !== before?.updatedAt) return false;
      const truck = await transaction.get(truckPath(moveId));
      const liveChildren = (await Promise.all(children.map(async ({ id }) => ({ id, data: await transaction.get(boxPath(moveId, id)) })))).filter(
        ({ data }) => data?.parentBoxCode === from,
      );
      const at = now();
      const migration = created.codeMigration && typeof created.codeMigration === 'object' ? (created.codeMigration as DocData) : {};
      transaction.set(newPath, {
        ...renamedBoxDocument(old, from, to, toBox(created).sequence, prefix, uid, at),
        codeMigration: { ...migration, from, state: 'cleaning' },
      });
      transaction.update(oldPath, { deleted: true, deletedAt: at, deletedBy: uid, renamedTo: to, codeChange: store.deleteField(), updatedAt: at, updatedBy: uid });
      for (const child of liveChildren) transaction.update(boxPath(moveId, child.id), { parentBoxCode: to, updatedAt: at });
      const truckPatch = renameBoxInTruckPlan(truck, from, to);
      if (truckPatch) transaction.update(truckPath(moveId), { ...truckPatch, updatedAt: at });
      return true;
    });
    if (swapped) break;
    if (attempt + 1 >= SWAP_ATTEMPTS) throw toolErrors.codeChangeConflict(from);
  }

  // 4. Limpeza: subcoleções antigas, filhas criadas depois da troca e estado final.
  const created = await store.get(newPath);
  const migration = created?.codeMigration && typeof created.codeMigration === 'object' ? (created.codeMigration as DocData) : null;
  if (migration && migration.state !== 'done') {
    const leftovers = [...(await subtree(store, oldPath)).keys()].map((path): DocWrite => ({ kind: 'update', path: `${oldPath}/${path}`, data: { deleted: true, deletedAt: now(), deletedBy: uid, updatedAt: now() } }));
    const children = (await store.where(boxesPath(moveId), 'parentBoxCode', from)).map(
      ({ id }): DocWrite => ({ kind: 'update', path: boxPath(moveId, id), data: { parentBoxCode: to, updatedAt: now() } }),
    );
    await chunked(store, [...leftovers, ...children]);
    await store.commit([{ kind: 'update', path: newPath, data: { codeMigration: { ...migration, state: 'done', finishedAt: now() }, updatedAt: now() } }]);
  }
  const final = await store.get(newPath);
  if (!final || isDeleted(final)) throw toolErrors.boxNotFound(to);
  return toBox(final);
}
