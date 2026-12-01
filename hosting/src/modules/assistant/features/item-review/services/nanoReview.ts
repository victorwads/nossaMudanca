import { sameName, type BoxForReview } from '@nossa-mudanca/app-tools';
import { MediaProcessingError } from '../../media-queue/services/mediaFailures';
import { promptNanoText, type NanoUsage } from '../../nano/services/nanoModel';
import { nanoToolCallingEnabled, promptNanoTools } from '../../nano/services/nanoTools';
import { parseReviewPlan, REVIEW_RESPONSE, type ReviewPlan } from './reviewPlan';

const proposalDescription = 'Propose item additions and corrections. Does not change app data.';
const photoDescription = 'photo description';
const proposal = {
  name: 'propose_item_plan',
  description: proposalDescription,
  inputSchema: REVIEW_RESPONSE,
};
const tooLarge = (error: unknown) =>
  error instanceof DOMException && error.name === 'QuotaExceededError';
const MAX_SESSIONS = 32;

export function reviewEvidence(box: BoxForReview) {
  return [
    ...box.photos.flatMap(({ description, extractedText, itemName }) =>
      [
        description ? { source: photoDescription, text: description, itemName } : null,
        extractedText ? { source: 'OCR', text: extractedText, itemName } : null,
      ].flatMap((entry) => entry ?? []),
    ),
    ...box.audios.flatMap(({ transcript }) =>
      transcript ? [{ source: 'transcript', text: transcript }] : [],
    ),
  ];
}
type Evidence = ReturnType<typeof reviewEvidence>;

/** Inspect all evidence in bounded sessions. Only return a whole, validated plan. */
export async function reviewWithNano(
  box: BoxForReview,
  instructions: string,
  signal: AbortSignal,
  onUsage: (usage: NanoUsage) => void,
): Promise<ReviewPlan> {
  const toolInstructions = `${instructions} Submit the plan via propose_item_plan exactly once, even if empty.`;
  let sessions = 0;
  let useTools = nanoToolCallingEnabled();
  const run = async (prompt: string) => {
    signal.throwIfAborted();
    if (++sessions > MAX_SESSIONS) throw new MediaProcessingError('reviewContext');
    if (useTools) {
      try {
        const result = await promptNanoTools({
          system: toolInstructions,
          messages: [{ role: 'user', content: [{ type: 'text', value: prompt }] }],
          tools: [proposal],
          signal,
          onUsage,
        });
        if (result.calls.length === 1 && result.calls[0])
          return parseReviewPlan(JSON.stringify(result.calls[0].arguments), box);
      } catch (error) {
        signal.throwIfAborted();
        if (tooLarge(error)) throw error;
      }
      // Experimental tool behavior is not required for this task. Stay on the same device.
      useTools = false;
    }
    return parseReviewPlan(
      await promptNanoText(`${instructions}\n${prompt}`, signal, REVIEW_RESPONSE, onUsage),
      box,
    );
  };
  const inventory = box.items.map(({ id, name, quantity }) => ({ id, name, quantity }));
  const all = reviewEvidence(box);
  if (!all.length) return { additions: [], updates: [] };
  const plan: ReviewPlan = { additions: [], updates: [] };
  const conflicts = new Set<string>();
  async function inspect(evidence: Evidence): Promise<void> {
    try {
      const result = await run(JSON.stringify({ inventory, evidence }));
      for (const addition of result.additions) {
        const existing = plan.additions.find(({ name }) => sameName(name, addition.name));
        if (!existing) plan.additions.push(addition);
        // Duplicate evidence is not a second object; disagreements never inflate quantity.
        else existing.quantity = Math.min(existing.quantity, addition.quantity);
      }
      for (const change of result.updates) {
        if (conflicts.has(change.id)) continue;
        const previous = plan.updates.find(({ id }) => id === change.id);
        if (!previous) plan.updates.push(change);
        else if (
          (['name', 'quantity', 'description'] as const).some(
            (key) =>
              previous[key] !== undefined &&
              change[key] !== undefined &&
              previous[key] !== change[key],
          )
        ) {
          conflicts.add(change.id);
          plan.updates = plan.updates.filter(({ id }) => id !== change.id);
        } else Object.assign(previous, change);
      }
    } catch (error) {
      signal.throwIfAborted();
      if (!tooLarge(error)) throw error;
      if (evidence.length > 1) {
        const midpoint = Math.ceil(evidence.length / 2);
        await inspect(evidence.slice(0, midpoint));
        await inspect(evidence.slice(midpoint));
        return;
      }
      const entry = evidence[0];
      if (!entry || entry.text.length <= 320) throw new MediaProcessingError('reviewContext');
      const center = Math.floor(entry.text.length / 2);
      const space = entry.text.lastIndexOf(' ', center);
      const split = space > center / 2 ? space : center;
      await inspect([{ ...entry, text: entry.text.slice(0, split) }]);
      await inspect([{ ...entry, text: entry.text.slice(split) }]);
    }
  }
  // Leave room for a structured response even where the browser does not report quota.
  let batch: Evidence = [];
  let chars = 0;
  for (const entry of all) {
    const size = entry.text.length;
    if (batch.length && chars + size > 3500) {
      await inspect(batch);
      batch = [];
      chars = 0;
    }
    batch.push(entry);
    chars += size;
  }
  if (batch.length) await inspect(batch);
  return parseReviewPlan(JSON.stringify(plan), box);
}
