import { ChatEntityCards, type ChatEntityLink } from '@design/chat';
import type { AssistantEntity } from '@nossa-mudanca/app-tools';
import { useTranslation } from '@/shared/i18n';
import type { ChatEntityRef } from '../models/chatEntity';
import { chatEntityPath } from '../models/chatEntityPath';

const icons: Record<AssistantEntity['type'], string> = {
  box: 'box',
  item: 'package',
  truck: 'truck',
  transport: 'truck',
  move: 'house',
  apartment: 'house',
  room: 'layout-grid',
  furniture: 'armchair',
  material: 'layers',
  model: 'boxes',
};

export function ChatToolEntities({ entities }: { entities: readonly ChatEntityRef[] }) {
  const { scoped: t, current } = useTranslation((i18n) => i18n.assistant.chat.entities);
  const items = entities.flatMap(({ entity, name, nameEn, caption }): ChatEntityLink[] => {
    const to = chatEntityPath(entity);
    if (!to) return [];
    const typeLabel = t.type[entity.type];
    const localizedName = current.locale.startsWith('en') ? (nameEn ?? name) : name;
    const label =
      entity.type === 'box'
        ? [entity.id, localizedName].filter(Boolean).join(' · ')
        : (localizedName ?? typeLabel);
    return [
      {
        to,
        label,
        icon: icons[entity.type],
        ...(label !== typeLabel ? { typeLabel } : {}),
        ...(caption ? { caption } : {}),
      },
    ];
  });
  return items.length ? <ChatEntityCards items={items} label={t.label} /> : null;
}
