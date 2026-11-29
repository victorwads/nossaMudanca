import { describe, expect, it } from 'vitest';
import {
  audioExtension,
  audioStoragePath,
  baseContentType,
  formatDuration,
  isLongEnough,
  pickRecordingMimeType,
} from './audio';

describe('audio', () => {
  it('escolhe o primeiro formato suportado', () => {
    expect(pickRecordingMimeType(() => true)).toBe('audio/webm;codecs=opus');
    expect(pickRecordingMimeType((type) => type === 'audio/mp4')).toBe('audio/mp4');
    expect(pickRecordingMimeType(() => false)).toBeNull();
  });

  it('mapeia tipo para extensão', () => {
    expect(audioExtension('audio/webm;codecs=opus')).toBe('webm');
    expect(audioExtension('audio/mp4')).toBe('m4a');
    expect(audioExtension('audio/ogg; codecs=opus')).toBe('ogg');
    expect(audioExtension('')).toBe('webm');
    expect(baseContentType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(baseContentType('video/webm')).toBe('audio/webm');
  });

  it('monta o caminho no Storage', () => {
    expect(audioStoragePath('m1', 'CX-001', 'a1', 'audio/mp4')).toBe(
      'moves/m1/boxes/CX-001/audios/a1.m4a',
    );
  });

  it('descarta toques curtos e formata a duração', () => {
    expect(isLongEnough(499)).toBe(false);
    expect(isLongEnough(500)).toBe(true);
    expect(formatDuration(7_400)).toBe('0:07');
    expect(formatDuration(750_000)).toBe('12:30');
  });
});
