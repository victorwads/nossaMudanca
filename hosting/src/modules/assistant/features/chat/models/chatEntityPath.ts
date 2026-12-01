import { assistantEntitySchema } from '@nossa-mudanca/app-tools';
import { planningPaths } from '@/modules/apartment';
import { packingPaths } from '@/modules/boxes';
import { membershipPaths } from '@/modules/moves';
import { transportPaths } from '@/modules/truck';

/** Allow-list routes; also validate restored history before generating a link. */
export function chatEntityPath(value: unknown): string | null {
  const parsed = assistantEntitySchema.safeParse(value);
  if (!parsed.success) return null;
  const { type, id, boxCode } = parsed.data;
  switch (type) {
    case 'box':
      return packingPaths.detail(id);
    case 'item':
      return boxCode ? packingPaths.item(boxCode, id) : null;
    case 'move':
      return membershipPaths.settings;
    case 'transport':
    case 'truck':
      return transportPaths.plan;
    case 'apartment':
      return planningPaths.root;
    case 'room':
      return planningPaths.room(id);
    case 'furniture':
      return planningPaths.editFurniture(id);
    case 'material':
    case 'model':
      return planningPaths.catalogEntry(type, id);
  }
}
