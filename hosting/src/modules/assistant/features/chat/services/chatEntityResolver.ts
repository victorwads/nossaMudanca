import type { AppToolsPort, AssistantEntity, ToolContext } from '@nossa-mudanca/app-tools';
import type { ChatEntityRef } from '../models/chatEntity';

/** Resolve real names and verify membership/visibility before producing a clickable card. */
export async function resolveChatEntities(
  port: AppToolsPort,
  ctx: ToolContext,
  moveId: string,
  entities: readonly AssistantEntity[],
): Promise<ChatEntityRef[]> {
  let plan: ReturnType<AppToolsPort['getApartmentPlan']> | undefined;
  let models: ReturnType<AppToolsPort['listModels']> | undefined;
  const boxes = new Map<string, ReturnType<AppToolsPort['getBox']>>();
  const unique = new Map(
    entities.map((entity) => [`${entity.type}:${entity.boxCode ?? ''}:${entity.id}`, entity]),
  );
  async function resolve(entity: AssistantEntity): Promise<ChatEntityRef | null> {
    const { type, id, boxCode } = entity;
    switch (type) {
      case 'box':
      case 'item': {
        const code = boxCode ?? id;
        const request = boxes.get(code) ?? port.getBox(ctx, { moveId, boxCode: code });
        boxes.set(code, request);
        const box = await request;
        if (type === 'box') return { entity, name: box.name };
        const item = box.items.find((entry) => entry.id === id);
        return item ? { entity, name: item.name } : null;
      }
      case 'room':
      case 'furniture':
      case 'apartment': {
        plan ??= port.getApartmentPlan(ctx, { moveId });
        const result = await plan;
        if (type === 'apartment') return { entity, ...(result.name ? { name: result.name } : {}) };
        const candidates =
          type === 'room'
            ? result.rooms.filter((room) => room.enabled !== false)
            : result.furniture;
        const found = candidates.find((entry) => entry.id === id);
        return found ? { entity, name: found.name } : null;
      }
      case 'material': {
        const { material } = await port.getMaterial(ctx, { materialId: id });
        return {
          entity,
          name: material.name,
          ...(material.nameEn ? { nameEn: material.nameEn } : {}),
        };
      }
      case 'model': {
        models ??= port.listModels(ctx, { moveId });
        const result = await models;
        const model = [...result.standard, ...result.models].find((entry) => entry.id === id);
        return model ? { entity, name: model.name } : null;
      }
      case 'truck':
        await port.getTruckPlan(ctx, { moveId });
        return { entity };
    }
  }
  const found = await Promise.all(
    [...unique.values()].map((entity) => resolve(entity).catch(() => null)),
  );
  return found.filter((entry): entry is ChatEntityRef => entry !== null);
}
