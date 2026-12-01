import type { AppToolsPort, AssistantEntity, ToolContext } from '@nossa-mudanca/app-tools';
import type { ChatEntityRef } from '../models/chatEntity';

export interface ChatReferencePort extends Pick<
  AppToolsPort,
  'getApartmentPlan' | 'getMaterial' | 'listModels'
> {
  readBoxReference(
    ctx: ToolContext,
    moveId: string,
    code: string,
    itemId?: string,
  ): Promise<string>;
  readMoveReference(ctx: ToolContext, moveId: string): Promise<string>;
  readMediaReference(ctx: ToolContext, path: string): Promise<void>;
}

/** Resolve real names and verify membership/visibility before producing a clickable card. */
export async function resolveChatEntities(
  port: ChatReferencePort,
  ctx: ToolContext,
  moveId: string,
  entities: readonly AssistantEntity[],
): Promise<ChatEntityRef[]> {
  let plan: ReturnType<AppToolsPort['getApartmentPlan']> | undefined;
  let models: ReturnType<AppToolsPort['listModels']> | undefined;
  let move: Promise<string> | undefined;
  const unique = new Map(
    entities.map((entity) => [`${entity.type}:${entity.boxCode ?? ''}:${entity.id}`, entity]),
  );
  async function resolve(entity: AssistantEntity): Promise<ChatEntityRef | null> {
    const { type, id, boxCode } = entity;
    switch (type) {
      case 'box':
      case 'item': {
        const name = await port.readBoxReference(
          ctx,
          moveId,
          boxCode ?? id,
          boxCode ? id : undefined,
        );
        return { entity, name };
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
      case 'move':
        if (id !== moveId) return null;
        move ??= port.readMoveReference(ctx, moveId);
        return { entity, name: await move };
      case 'truck':
      case 'transport':
        move ??= port.readMoveReference(ctx, moveId);
        await move;
        return { entity };
    }
  }
  const found = await Promise.all(
    [...unique.values()].map((entity) => resolve(entity).catch(() => null)),
  );
  return found.filter((entry): entry is ChatEntityRef => entry !== null);
}
