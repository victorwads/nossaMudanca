import { sameName, type BoxForReview } from '@nossa-mudanca/app-tools';
import { z } from 'zod';
import { MediaProcessingError } from '../../media-queue/services/mediaFailures';

const fields = {
  name: z.string().trim().min(1).max(120),
  quantity: z.number().int().min(1).max(10000),
  description: z.string().trim().max(2000),
};
const schema = z.strictObject({
  additions: z.array(z.strictObject(fields)).max(40),
  updates: z
    .array(
      z.strictObject({
        id: z.string(),
        name: fields.name.optional(),
        quantity: fields.quantity.optional(),
        description: fields.description.optional(),
      }),
    )
    .max(40),
});
export type ReviewPlan = z.infer<typeof schema>;
// The browser only needs the schema body, not the JSON Schema dialect identifier.
const { $schema: _dialect, ...response } = z.toJSONSchema(schema);
export const REVIEW_RESPONSE = response;

export function parseReviewPlan(raw: string, box: BoxForReview): ReviewPlan {
  try {
    const text = raw.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i, '$1');
    const result = schema.parse(JSON.parse(text));
    const ids = new Set<string>();
    for (const change of result.updates) {
      if (
        ids.has(change.id) ||
        !box.items.some(({ id }) => change.id === id) ||
        (change.name === undefined &&
          change.quantity === undefined &&
          change.description === undefined)
      )
        throw new Error();
      ids.add(change.id);
    }
    const names = box.items.map(({ name }) => name);
    const renamed = result.updates.flatMap(({ id, name }) =>
      name && !sameName(name, box.items.find((item) => item.id === id)?.name ?? '') ? [name] : [],
    );
    for (const name of [...renamed, ...result.additions.map((item) => item.name)]) {
      if (names.some((existing) => sameName(name, existing))) throw new Error();
      names.push(name);
    }
    return result;
  } catch {
    // Do not persist model output or evidence in the failure store.
    throw new MediaProcessingError('invalidResponse');
  }
}
