import { detectHomeImport, MAX_HOME_MODEL_BYTES } from '@nossa-mudanca/planner-core';
import { getCatalogService } from '@/shared/catalog';
import { importHomeModels, type HomeModelCatalog } from './homeModelTransfer';

export interface ModelImportResult {
  created: number;
  invalid: string[];
  duplicates: string[];
  failed: string[];
}

async function importFile(file: File, moveId: string, service: HomeModelCatalog, ids: Set<string>) {
  if (file.size > Math.ceil(MAX_HOME_MODEL_BYTES / 3) * 4 + 1024 * 1024) return 'invalid';
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    return 'invalid';
  }
  const document = detectHomeImport(json);
  if (document.kind !== 'model') return 'invalid';
  const { model } = document;
  if (ids.has(model.id)) return 'duplicates';
  ids.add(model.id);
  try {
    await importHomeModels(service, moveId, [model], new Set());
    return 'created';
  } catch {
    return 'failed';
  }
}

/** One transaction per model preserves existing models and lets valid files succeed independently. */
export async function importMoveModels(
  files: readonly File[],
  moveId: string,
): Promise<ModelImportResult> {
  const result: ModelImportResult = { created: 0, invalid: [], duplicates: [], failed: [] };
  const service = getCatalogService();
  if (!service) return { ...result, failed: files.map((file) => file.name) };
  let ids: Set<string>;
  try {
    ids = new Set((await service.list(moveId, true)).models.map((model) => model.id));
  } catch {
    return { ...result, failed: files.map((file) => file.name) };
  }
  for (let i = 0; i < files.length; i += 8) {
    const group = files.slice(i, i + 8);
    const outcomes = await Promise.all(group.map((file) => importFile(file, moveId, service, ids)));
    outcomes.forEach((outcome, index) => {
      if (outcome === 'created') result.created++;
      else if (group[index]) result[outcome].push(group[index].name);
    });
  }
  return result;
}
