import type { AssistantEntity, AssistantShowItem, ToolContext } from '@nossa-mudanca/app-tools';
import { chatMediaReference } from '../models/chatMedia';
import type { ChatPresentationItem } from '../models/chatPresentation';
import { resolveChatEntities, type ChatReferencePort } from './chatEntityResolver';

const refKey = ({
  type,
  id,
  boxCode,
}: {
  type: string;
  id: string;
  boxCode?: string | undefined;
}) => `${type}:${boxCode ?? ''}:${id}`;

export async function resolveChatPresentation(
  port: ChatReferencePort,
  ctx: ToolContext,
  moveId: string,
  refs: readonly AssistantShowItem[],
) {
  const unique = [...new Map(refs.map((ref) => [refKey(ref), ref])).values()];
  const entityRefs = unique.flatMap(({ type, id, boxCode }): AssistantEntity[] =>
    type === 'audio' || type === 'photo' ? [] : [{ type, id, boxCode }],
  );
  const entities = resolveChatEntities(port, ctx, moveId, entityRefs).then(
    (entries) => new Map(entries.map((entry) => [refKey(entry.entity), entry])),
  );
  const items = await Promise.all(
    unique.map(async (selection): Promise<ChatPresentationItem | null> => {
      const { type, id, caption } = selection;
      const label = caption ? { caption } : {};
      if (type === 'photo' || type === 'audio') {
        const ref = chatMediaReference(type, id, moveId);
        if (!ref) return null;
        return port
          .readMediaReference(ctx, id)
          .then((): ChatPresentationItem => ({ kind: 'media', ref: { ...ref, ...label } }))
          .catch(() => null);
      }
      const ref = (await entities).get(refKey(selection));
      return ref ? { kind: 'entity', ref: { ...ref, ...label } } : null;
    }),
  );
  return {
    shown: unique.flatMap(({ type, id, boxCode }, i) =>
      items[i] ? [{ type, id, ...(boxCode ? { boxCode } : {}) }] : [],
    ),
    unavailable: unique.flatMap(({ type, id, boxCode }, i) =>
      items[i] ? [] : [{ type, id, ...(boxCode ? { boxCode } : {}) }],
    ),
    presentation: items.filter((item): item is ChatPresentationItem => item !== null),
  };
}
