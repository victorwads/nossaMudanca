import { expect, it } from 'vitest';
import { pendingReviewResult } from './reviewInstructions.js';
import type { BoxForReview } from './types.js';

const moveId = "fixture";
function fixture(code: string, count: number): BoxForReview {
  return { code, name: code, category: "", aiReview: { status: "pending" }, expectedContentChangedAt: null,
    items: [{ id: "i1", name: "Prato", quantity: 1, description: "" }],
    photos: Array.from({ length: count }, (_, i) => ({ path: `${code}/p${i}`, itemId: "i1", itemName: "Prato", description: `Foto ${i} ${"a".repeat(1200)}`, extractedText: "OCR", createdAt: "2026-01-01" })),
    audios: [{ path: `${code}/a1`, transcript: "Prato embalado", createdAt: "2026-01-01" }],
  };
}

it('returns each complete box and continues after a removed or validated cursor', () => {
  const one = fixture("CX-001", 24);
  const two = fixture("CX-002", 9);
  const full = pendingReviewResult({ moveId }, [two, one]);
  expect(full.boxes.flatMap((box) => box.photos)).toHaveLength(33);
  expect(full.nextCursor).toBeNull();
  const first = pendingReviewResult({ moveId, limit: 1 }, [two, one]);
  expect(first.nextCursor).toBe(one.code);
  expect(first.boxes[0]?.photos.at(-1)).toEqual({ itemName: "Prato", description: one.photos[23]?.description, extractedText: "OCR" });
  expect(first.boxes[0]?.audios).toEqual([{ transcript: "Prato embalado" }]);
  expect(first.boxes[0]?.items[0]?.id).toBe("i1");
  const second = pendingReviewResult({ moveId, limit: 1, cursor: first.nextCursor ?? undefined, includeInstructions: false }, [two]);
  expect(second).not.toHaveProperty("instructions");
  expect(first.instructions.join(" ")).toContain("includeInstructions:false");
  expect(second.boxes[0]?.photos).toHaveLength(9);
  expect(second.nextCursor).toBeNull();
});
