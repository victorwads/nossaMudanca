import type { ChatMessage, ChatToolDeclaration } from './chatProvider';
import type { ChatTool } from './chatTurn';

export const jsonBytes = (value: unknown) => new TextEncoder().encode(JSON.stringify(value)).length;
const normalized = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();
const domains = {
  boxes:
    /\b(caixas?|boxes?|cx-\d+|cr-\d+|ci-\d+|guardei|guarde|embalad[oa]s?|packed|itens?|items?|fotos?|photos?|audios?|recordings?|ocr|transcri\w*)\b/,
  home: /\b(planta|floor plan|apartamento|apartment|novo lar|new home|moveis|movel|furniture|comodos?|rooms?|texturas?|textures?|materiais?|materials?)\b/,
  truck: /\b(transporte|transport|truck|caminhao|carro|carga|cargo)\b/,
  move: /\b(mudancas?|moving|moves?|enderecos?|address|horarios?|membros?|members?|datas?)\b/,
};

/** Stable by scope, not by tool result, date or message ID. Ambiguous turns retain all tools. */
export function selectChatTools(
  tools: readonly ChatTool[],
  userText: string,
  previousUserText = '',
) {
  const find = (text: string) =>
    Object.entries(domains)
      .filter(([, rule]) => rule.test(normalized(text)))
      .map(([domain]) => domain);
  const requested = find(userText);
  const scopes = new Set(requested.length ? requested : find(previousUserText));
  if (!scopes.size) return tools;
  return tools
    .filter(
      ({ declaration: { name } }) => name === 'ui_show' || scopes.has(name.split('_')[0] ?? ''),
    )
    .sort((a, b) => a.declaration.name.localeCompare(b.declaration.name, 'en'));
}

function short(text: string, max: number) {
  if (text.length <= max) return text;
  const cut = text.lastIndexOf(' ', max - 1);
  return text.slice(0, cut > max / 2 ? cut : max - 1) + '…';
}

function compactSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(compactSchema);
  if (typeof schema !== 'object' || schema === null) return schema;
  return Object.fromEntries(
    Object.entries(schema).flatMap(([key, value]) => {
      if (key === '$schema') return [];
      if (key === 'properties' && value && typeof value === 'object')
        return [
          [
            key,
            Object.fromEntries(
              Object.entries(value as Record<string, unknown>).map(([name, child]) => [
                name,
                compactSchema(child),
              ]),
            ),
          ],
        ];
      return [
        [
          key,
          key === 'description' && typeof value === 'string'
            ? short(value, 112)
            : compactSchema(value),
        ],
      ];
    }),
  );
}

export function compactTool({
  name,
  description,
  parameters,
}: ChatToolDeclaration): ChatToolDeclaration {
  return {
    name,
    description: short(description, 150),
    parameters: compactSchema(parameters) as Record<string, unknown>,
  };
}

/** Keep whole tool/function pairs. The current turn is never replaced during provider rounds. */
export function boundedChatHistory(messages: readonly ChatMessage[]): ChatMessage[] {
  const starts = messages.flatMap((message, i) => (message.role === 'user' ? [i] : []));
  const current = starts.at(-1) ?? 0;
  const selected = messages.slice(current);
  let bytes = 0;
  for (let i = starts.length - 2; i >= Math.max(0, starts.length - 7); i--) {
    const from = starts[i] ?? 0;
    const until = starts[i + 1] ?? current;
    const turn = messages.slice(from, until);
    const size = jsonBytes(turn);
    if (bytes + size > 8192) break;
    selected.unshift(...turn);
    bytes += size;
  }
  return selected;
}

const keyOrder = [
  'result',
  'instructions',
  'mode',
  'fallbackReason',
  'code',
  'boxCode',
  'id',
  'itemId',
  'path',
  'name',
  'itemName',
  'expectedContentChangedAt',
  'quantity',
];
const priority = new Map(keyOrder.map((key, index) => [key, index]));
const omitted = new Set([
  'storagePath',
  'sizeBytes',
  'storageGeneration',
  'downloadUrl',
  'uploadedBy',
  'updatedAt',
  'updatedBy',
  'createdAt',
  'describedAt',
  'extractedAt',
  'transcribedAt',
  'describedSource',
  'extractedSource',
  'transcribedSource',
]);

/** Deterministic projection, not a second model request. Keep the original for the visual activity. */
export function compactToolResponse(response: Record<string, unknown>, tool: string) {
  if (jsonBytes(response) <= 3600) return response;
  const limit = tool === 'boxes_list_pending_review' ? 16_000 : 4000;
  const state = { reduced: false };
  function project(value: unknown, budget: number, key = ''): unknown {
    if (typeof value === 'string') {
      const max = key === 'instructions' ? budget : Math.min(700, budget);
      if (
        ['path', 'id', 'itemId', 'expectedContentChangedAt'].includes(key) &&
        value.length > max
      ) {
        state.reduced = true;
        return null;
      }
      if (value.length <= max) return value;
      state.reduced = true;
      return short(value, max);
    }
    if (value === null || typeof value !== 'object') return value;
    const list: unknown[] = [];
    const entries: [string, unknown][] = [];
    const array = Array.isArray(value);
    const items: [string, unknown][] = Object.entries(value);
    if (!array) items.sort(([a], [b]) => (priority.get(a) ?? 100) - (priority.get(b) ?? 100));
    let left = budget - 2;
    for (const [field, raw] of items) {
      if (omitted.has(field) || left < 160 || (array && list.length >= (key === 'hits' ? 8 : 24))) {
        state.reduced = true;
        continue;
      }
      const cost = array ? 2 : jsonBytes(field) + 3;
      const room = left - cost;
      const projected = project(
        raw,
        key === 'hits' ? Math.min(450, room) : room,
        array ? key : field,
      );
      const size = jsonBytes(projected);
      if (size > room) {
        state.reduced = true;
        continue;
      }
      if (array) list.push(projected);
      else entries.push([field, projected]);
      left -= size + cost;
    }
    return array ? list : Object.fromEntries(entries);
  }
  const payload = project(response, limit - 200) as Record<string, unknown>;
  return state.reduced ? { ...payload, truncated: true } : payload;
}
