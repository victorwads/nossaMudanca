import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RecorderStartFailure } from './audioRecorder';
import { createAudioRecorder } from './audioRecorder';

function fakeStream() {
  const track = {
    readyState: 'live' as MediaStreamTrackState,
    stop: vi.fn(() => {
      track.readyState = 'ended';
    }),
  };
  const stream = { getTracks: () => [track], getAudioTracks: () => [track] };
  return { stream: stream as unknown as MediaStream, track };
}

function fakeRecorder() {
  const listeners: Record<string, ((event: { data: Blob }) => void)[]> = {};
  const recorder = {
    state: 'inactive' as RecordingState,
    mimeType: 'audio/webm;codecs=opus',
    start: vi.fn(() => {
      recorder.state = 'recording';
    }),
    stop: vi.fn(() => {
      recorder.state = 'inactive';
      listeners.dataavailable?.forEach((listener) => {
        listener({ data: new Blob(['abc']) });
      });
      listeners.stop?.forEach((listener) => {
        listener({ data: new Blob() });
      });
    }),
    addEventListener: (name: string, listener: (event: { data: Blob }) => void) => {
      (listeners[name] ??= []).push(listener);
    },
  };
  return recorder as unknown as MediaRecorder;
}

const reasonOf = (error: unknown) => (error as RecorderStartFailure).reason;

describe('createAudioRecorder', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('desiste após o tempo limite e fecha o microfone que chegar depois', async () => {
    const late = fakeStream();
    let resolve: (stream: MediaStream) => void = () => undefined;
    const recorder = createAudioRecorder({
      timeoutMs: 8000,
      permissionState: () => Promise.resolve(null),
      getUserMedia: () =>
        new Promise((done) => {
          resolve = done;
        }),
      createRecorder: fakeRecorder,
    });
    const started = recorder.start().catch(reasonOf);
    await vi.advanceTimersByTimeAsync(8000);
    expect(await started).toBe('timeout');
    resolve(late.stream);
    await vi.advanceTimersByTimeAsync(0);
    expect(late.track.stop).toHaveBeenCalled();
  });

  it('traduz permissão negada e microfone ausente', async () => {
    const fail = (name: string) =>
      createAudioRecorder({
        permissionState: () => Promise.resolve(null),
        getUserMedia: () => Promise.reject(Object.assign(new Error(name), { name })),
      })
        .start()
        .catch(reasonOf);
    expect(await fail('NotAllowedError')).toBe('denied');
    expect(await fail('NotFoundError')).toBe('unavailable');
    expect(await fail('NotReadableError')).toBe('busy');
    const blocked = createAudioRecorder({ permissionState: () => Promise.resolve('denied') });
    expect(await blocked.start().catch(reasonOf)).toBe('denied');
  });

  it('reaproveita o microfone entre gravações e fecha depois de ocioso', async () => {
    const mic = fakeStream();
    const getUserMedia = vi.fn(() => Promise.resolve(mic.stream));
    let clock = 0;
    const recorder = createAudioRecorder({
      keepAliveMs: 15000,
      permissionState: () => Promise.resolve('granted'),
      getUserMedia,
      createRecorder: fakeRecorder,
      now: () => clock,
    });
    const first = await recorder.start();
    clock = 1200;
    const result = await first.stop();
    expect(result).toMatchObject({ contentType: 'audio/webm', durationMs: 1200 });
    expect(result.blob.size).toBe(3);
    await vi.advanceTimersByTimeAsync(5000);
    (await recorder.start()).cancel();
    expect(getUserMedia).toHaveBeenCalledTimes(1);
    expect(mic.track.stop).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(15000);
    expect(mic.track.stop).toHaveBeenCalled();
  });

  it('release fecha o microfone na hora', async () => {
    const mic = fakeStream();
    const recorder = createAudioRecorder({
      permissionState: () => Promise.resolve(null),
      getUserMedia: () => Promise.resolve(mic.stream),
    });
    await recorder.prepare();
    recorder.release();
    expect(mic.track.stop).toHaveBeenCalled();
  });
});
