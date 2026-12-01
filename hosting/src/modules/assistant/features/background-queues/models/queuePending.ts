import type { MediaAsset } from '@/shared/media/firebaseMedia';

export type QueueSection = 'search' | 'images' | 'audio' | 'reviews';

/** Entries shown in the header popover before "and N more". */
export const POPOVER_LIMIT = 8;

export interface PendingEntry {
  id: string;
  boxCode: string;
  boxName: string;
  /** Present when the media belongs to an item instead of the box itself. */
  itemId?: string;
  media?: MediaAsset;
}

interface MediaCandidate extends MediaAsset {
  boxPath: string;
  ownerPath?: string;
}

const lastSegment = (path: string) => path.slice(path.lastIndexOf('/') + 1);
const byCode = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

function sorted(entries: PendingEntry[]) {
  return entries.sort((a, b) => byCode(a.boxCode, b.boxCode) || byCode(a.id, b.id));
}

export function boxEntries(
  boxes: readonly { code: string; name?: string }[],
  names: ReadonlyMap<string, string>,
): PendingEntry[] {
  return sorted(
    boxes.map(({ code, name }) => ({
      id: code,
      boxCode: code,
      boxName: name ?? names.get(code) ?? '',
    })),
  );
}

export function mediaEntries(
  candidates: readonly MediaCandidate[],
  names: ReadonlyMap<string, string>,
): PendingEntry[] {
  return sorted(
    candidates.map((candidate) => {
      const boxCode = lastSegment(candidate.boxPath);
      const itemId =
        candidate.ownerPath && candidate.ownerPath !== candidate.boxPath
          ? lastSegment(candidate.ownerPath)
          : undefined;
      return {
        id: candidate.path,
        boxCode,
        boxName: names.get(boxCode) ?? '',
        ...(itemId ? { itemId } : {}),
        media: candidate,
      };
    }),
  );
}

export function limitEntries<T>(entries: readonly T[], limit = POPOVER_LIMIT) {
  return { shown: entries.slice(0, limit), more: Math.max(0, entries.length - limit) };
}

/** Position of each entry among the pending entries of the same box (1-based). */
export function numberWithinBox(entries: readonly PendingEntry[]): Map<string, number> {
  const seen = new Map<string, number>();
  const numbers = new Map<string, number>();
  for (const { id, boxCode } of entries) {
    const next = (seen.get(boxCode) ?? 0) + 1;
    seen.set(boxCode, next);
    numbers.set(id, next);
  }
  return numbers;
}
