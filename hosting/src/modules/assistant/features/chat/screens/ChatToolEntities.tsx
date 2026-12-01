import { ChatEntityCards, type ChatEntityLink } from '@design/chat';
import type { AssistantEntity } from '@nossa-mudanca/app-tools';
import { useTranslation } from '@/shared/i18n';
import { packingPaths } from '@/modules/boxes';
import { mediaOrigin } from '../models/chatMedia';
import type { ChatPresentationItem } from '../models/chatPresentation';
import { chatEntityPath } from '../models/chatEntityPath';

const icons: Record<AssistantEntity['type'], string> = {
  box: 'box',
  item: 'package',
  truck: 'truck',
  transport: 'truck',
  move: 'map-pin',
  apartment: 'house',
  room: 'layout-grid',
  furniture: 'armchair',
  material: 'layers',
  model: 'boxes',
};

export function ChatToolEntities({
  items,
  prefix,
  inline = false,
}: {
  items: readonly ChatPresentationItem[];
  prefix?: string;
  inline?: boolean;
}) {
  const { scoped: t, current } = useTranslation((i18n) => i18n.assistant.chat);
  const links = items.flatMap((item): ChatEntityLink[] => {
    if (item.kind === 'media') {
      const ref = item.ref;
      const origin = mediaOrigin(ref);
      if (!origin) return [];
      const to = origin.itemId
        ? packingPaths.item(origin.boxCode, origin.itemId)
        : packingPaths.tab(origin.boxCode, ref.kind === 'audio' ? 'audios' : 'fotos');
      return [
        {
          to,
          icon: ref.kind === 'photo' ? 'image' : 'audio-lines',
          label: ref.caption ?? `${t.media[ref.kind]} · ${origin.boxCode}`,
          typeLabel: t.media[ref.kind],
          caption: origin.boxCode,
        },
      ];
    }
    const { entity, name, nameEn, caption } = item.ref;
    const to = chatEntityPath(entity);
    if (!to) return [];
    const title = current.locale.startsWith('en') ? (nameEn ?? name) : name;
    const typeLabel = t.entities.type[entity.type];
    const label =
      entity.type === 'box' ? [entity.id, title].filter(Boolean).join(' · ') : (title ?? typeLabel);
    return [
      {
        to,
        label,
        icon: icons[entity.type],
        ...(entity.type === 'box' && !inline ? { shortLabel: entity.id } : {}),
        ...(label !== typeLabel ? { typeLabel } : {}),
        ...(caption ? { caption } : {}),
      },
    ];
  });
  return links.length ? (
    <ChatEntityCards items={links} label={t.entities.label} prefix={prefix} inline={inline} />
  ) : null;
}
