import { isDeleted, itemUpdatePatch, newItem, toItem, type DocData } from './documents.js';
import { conflict, invalid, notFound } from './errors.js';
import { sameName } from './text.js';
import { MAX_REVIEW_ITEMS } from './reviewInstructions.js';
import type { ToolInput } from './tools.js';

export type ReviewedItem = ToolInput<'boxes_mark_reviewed'>['items'][number];

/** Plan all writes before touching the transaction. Review quantities are absolute, not increments. */
export function reviewItemWrites(
  items: readonly ReviewedItem[],
  current: readonly { id: string; data: DocData }[],
  generateId: () => string,
  touch: { updatedAt: string; updatedBy: string },
) {
  if (items.length < 1 || items.length > MAX_REVIEW_ITEMS) throw invalid('Informe de 1 a 200 itens para revisar a caixa.');
  const live = current.filter(({ data }) => !isDeleted(data));
  const resolved = new Set<string>();
  const newNames: string[] = [];
  return items.map((input) => {
    const matches = input.id ? live.filter(({ id }) => id === input.id) : live.filter(({ data }) => typeof data.name === 'string' && sameName(data.name, input.name));
    if (matches.length > 1) throw conflict('Há itens homônimos. Informe o ID de cada item existente.');
    const existing = matches[0];
    if (input.id && !existing) throw notFound('Item da revisão não encontrado nesta caixa.');
    if (existing) {
      if (resolved.has(existing.id)) throw invalid('O mesmo item aparece mais de uma vez na revisão.');
      resolved.add(existing.id);
      const patch = itemUpdatePatch(input, touch);
      return { kind: 'update' as const, id: existing.id, document: patch, item: toItem(existing.id, { ...existing.data, ...patch }) };
    }
    if (newNames.some((name) => sameName(name, input.name))) throw invalid('O mesmo item novo aparece mais de uma vez na revisão.');
    newNames.push(input.name);
    const id = generateId();
    return { kind: 'create' as const, id, ...newItem(id, input, touch) };
  });
}
