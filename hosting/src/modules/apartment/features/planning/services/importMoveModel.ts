import { moveModelSchema } from '@nossa-mudanca/planner-core';
import { getCatalogService } from '@/shared/catalog';

export interface ModelImportResult {
  created: number;
  invalid: string[];
  duplicates: string[];
  failed: string[];
}

async function importFile(file: File, moveId: string) {
  if (file.size > 1024 * 1024) return 'invalid';
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    return 'invalid';
  }
  const parsed = moveModelSchema.safeParse(json);
  if (!parsed.success) return 'invalid';
  const service = getCatalogService();
  if (!service) return 'failed';
  try {
    return (await service.create(moveId, parsed.data)) ? 'created' : 'duplicates';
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
  for (let i = 0; i < files.length; i += 8) {
    const group = files.slice(i, i + 8);
    const outcomes = await Promise.all(group.map((file) => importFile(file, moveId)));
    outcomes.forEach((outcome, index) => {
      if (outcome === 'created') result.created++;
      else if (group[index]) result[outcome].push(group[index].name);
    });
  }
  return result;
}
