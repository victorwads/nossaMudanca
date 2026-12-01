import * as THREE from 'three';

/** Log-average linear luminance kept at exposure 1 (calibrated on the daytime exterior). */
const KEY = 0.3;
/** Partial compensation keeps the mood: night stays darker, a sunlit room stays bright. */
const STRENGTH = 0.7;
const MIN = 0.3;
const MAX = 2;
/** Eyes close faster than they open (seconds⁻¹, in log space). */
const DARKEN_RATE = 3;
const BRIGHTEN_RATE = 1.2;
const PROBE_MS = 250;
const WIDTH = 48;
const HEIGHT = 27;

/** Pure helpers, exported for tests. */
export function logAverageLuminance(pixels: ArrayLike<number>) {
  let sum = 0;
  let count = 0;
  for (let i = 0; i + 2 < pixels.length; i += 4) {
    const r = pixels[i] ?? 0;
    const g = pixels[i + 1] ?? 0;
    const b = pixels[i + 2] ?? 0;
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    if (!Number.isFinite(luminance)) continue;
    sum += Math.log(1e-4 + Math.max(0, luminance));
    count++;
  }
  return count ? Math.exp(sum / count) : KEY;
}

export function targetExposure(average: number) {
  const ratio = KEY / Math.max(1e-4, average);
  return THREE.MathUtils.clamp(ratio ** STRENGTH, MIN, MAX);
}

export function adapt(current: number, target: number, dt: number) {
  const rate = target < current ? DARKEN_RATE : BRIGHTEN_RATE;
  const k = 1 - Math.exp(-rate * Math.min(Math.max(dt, 0), 0.5));
  return Math.exp(Math.log(current) + (Math.log(target) - Math.log(current)) * k);
}

/**
 * Eye adaptation ("pupila"): measures the scene in linear HDR on a tiny raster
 * probe and eases the tone-mapping exposure toward a mid-grey key. The readback is
 * asynchronous (WebGL2 fence), so it never stalls the frame.
 */
export class AutoExposure {
  private readonly target: THREE.WebGLRenderTarget | null;
  private readonly buffer = new Float32Array(WIDTH * HEIGHT * 4);
  private pending = false;
  private last = -Infinity;
  private goal = 1;
  private disposed = false;
  value = 1;

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.target = renderer.extensions.has('EXT_color_buffer_float')
      ? new THREE.WebGLRenderTarget(WIDTH, HEIGHT, {
          type: THREE.FloatType,
          depthBuffer: true,
          minFilter: THREE.NearestFilter,
          magFilter: THREE.NearestFilter,
        })
      : null;
  }

  /** Restarts from the neutral exposure (e.g. after switching Day/Night). */
  reset() {
    this.value = this.goal = 1;
    this.last = -Infinity;
  }

  update(scene: THREE.Scene, camera: THREE.Camera, now: number, dt: number) {
    const target = this.target;
    if (target && !this.pending && now - this.last >= PROBE_MS) {
      this.last = now;
      this.probe(target, scene, camera);
    }
    this.value = adapt(this.value, this.goal, dt);
    return this.value;
  }

  private probe(target: THREE.WebGLRenderTarget, scene: THREE.Scene, camera: THREE.Camera) {
    const renderer = this.renderer;
    const previous = renderer.getRenderTarget();
    const autoUpdate = renderer.shadowMap.autoUpdate;
    // Reuse this frame's shadow maps; the probe must stay a cheap extra draw.
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(previous);
    renderer.shadowMap.autoUpdate = autoUpdate;
    this.pending = true;
    renderer
      .readRenderTargetPixelsAsync(target, 0, 0, WIDTH, HEIGHT, this.buffer)
      .then(() => {
        if (!this.disposed) this.goal = targetExposure(logAverageLuminance(this.buffer));
      })
      .catch(() => {
        /* Readback unsupported: keep the current exposure. */
      })
      .finally(() => {
        this.pending = false;
      });
  }

  dispose() {
    this.disposed = true;
    this.target?.dispose();
  }
}
