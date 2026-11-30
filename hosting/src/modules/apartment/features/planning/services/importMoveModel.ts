import { moveModelSchema } from '@nossa-mudanca/planner-core';
import { getCatalogService } from '@/shared/catalog';

export async function importMoveModel(file: File, moveId: string) {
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
  if (!service) return 'error';
  try {
    const created = await service.create(moveId, parsed.data);
    return created ? 'done' : 'duplicate';
  } catch {
    return 'error';
  }
}
