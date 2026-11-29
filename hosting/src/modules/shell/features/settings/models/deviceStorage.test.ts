import { describe, expect, it } from 'vitest';
import { classifyCachedEntry } from './deviceStorage';

const storageUrl = (path: string) =>
  `https://firebasestorage.googleapis.com/v0/b/x/o/${encodeURIComponent(path)}?alt=media`;

describe('classifyCachedEntry', () => {
  it('usa o caminho do Storage', () => {
    expect(classifyCachedEntry(storageUrl('moves/m/boxes/CX-001/audios/a.mp4'), null)).toBe(
      'audio',
    );
    expect(classifyCachedEntry(storageUrl('moves/m/boxes/CX-001/items/i/photos/p.jpg'), null)).toBe(
      'photo',
    );
  });
  it('cai para contentType e extensão', () => {
    expect(classifyCachedEntry('https://x.dev/file', 'audio/webm')).toBe('audio');
    expect(classifyCachedEntry('https://x.dev/file', 'image/png')).toBe('photo');
    expect(classifyCachedEntry('https://x.dev/a.m4a', null)).toBe('audio');
    expect(classifyCachedEntry('https://x.dev/index.js', 'text/javascript')).toBe('other');
  });
});
