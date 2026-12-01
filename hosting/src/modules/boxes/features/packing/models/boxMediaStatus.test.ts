import { describe, expect, it } from 'vitest';
import { mediaStatusOf } from './boxMediaStatus';

describe('box media status', () => {
  it('treats verified empty OCR and silent audio as processed', () => {
    expect(
      mediaStatusOf(
        [{ description: 'Louça', extractedText: '' }],
        [{ transcript: '', transcribedBy: 'ai' }],
      ),
    ).toBe('processed');
  });
  it('marks any missing output as pending and ignores removed media', () => {
    expect(
      mediaStatusOf([{ description: 'Louça', extractedText: '' }, { extractedText: 'Frágil' }], []),
    ).toBe('processing');
    expect(mediaStatusOf([{ description: 'Louça' }], [])).toBe('processing');
    expect(mediaStatusOf([], [{ transcript: '' }])).toBe('processing');
    expect(mediaStatusOf([{ deleted: true }], [{ deletedAt: 'earlier' }])).toBeNull();
  });
});
