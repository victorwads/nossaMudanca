import * as THREE from 'three';
import type { WebGLPathTracer } from 'three-gpu-pathtracer';
import { skyEnvironment } from './surfaces';
import { isRaytracing, type Viewer3DLighting, type Viewer3DQuality } from './types';

export type TraceState = 'idle' | 'preparing' | 'active' | 'unavailable';
export const TRACE_SAMPLES = 96;

export class SceneQuality {
  private quality: Viewer3DQuality = 'fast';
  private lighting: Viewer3DLighting = 'day';
  private backgroundDirty = false;
  private materialsDirty = false;
  private lightsDirty = false;
  private environment: THREE.Texture | null = null;
  private tracer: WebGLPathTracer | null = null;
  private trace: TraceState = 'idle';
  private dirty = true;
  private paused = false;
  private revision = 0;

  private samples = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly sun: THREE.DirectionalLight,
    private readonly fill: THREE.HemisphereLight,
    private readonly onTrace: (state: TraceState, samples?: number) => void,
  ) {}

  private report(state: TraceState, samples?: number) {
    if (this.trace === state && this.samples === (samples ?? 0)) return;
    this.trace = state;
    this.samples = samples ?? 0;
    this.onTrace(state, samples);
  }

  set(quality: Viewer3DQuality) {
    if (this.quality === quality) return;
    this.quality = quality;
    const revision = ++this.revision;
    const realistic = quality !== 'fast';
    this.renderer.shadowMap.enabled = realistic;
    // Khronos Neutral is ~identity for mid-tones (keeps the Fast look) and only rolls off
    // highlights, so ceiling lights no longer clip; it also honours auto exposure.
    this.renderer.toneMapping = realistic ? THREE.ACESFilmicToneMapping : THREE.NeutralToneMapping;
    this.applyLighting();
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        for (const material of [object.material as THREE.Material | THREE.Material[]].flat())
          material.needsUpdate = true;
      }
    });
    if (!isRaytracing(quality)) {
      this.report('idle');
      return;
    }
    this.dirty = true;
    if (this.tracer) {
      this.report('preparing');
      return;
    }
    if (!this.renderer.extensions.has('EXT_color_buffer_float')) {
      this.report('unavailable');
      return;
    }
    this.report('preparing');
    void import('three-gpu-pathtracer')
      .then(({ WebGLPathTracer: Tracer }) => {
        if (revision !== this.revision) return;
        const tracer = new Tracer(this.renderer);
        tracer.bounces = 4;
        tracer.transmissiveBounces = 4;
        tracer.textureSize.set(512, 512);
        tracer.tiles.set(2, 2);
        tracer.renderDelay = 160;
        tracer.fadeDuration = 0;
        tracer.minSamples = 1;
        this.tracer = tracer;
      })
      .catch(() => {
        if (revision === this.revision) this.report('unavailable');
      });
  }

  setLighting(lighting: Viewer3DLighting) {
    this.lighting = lighting;
    this.applyLighting();
    this.backgroundDirty = this.materialsDirty = this.lightsDirty = true;
  }

  private applyLighting() {
    const realistic = this.quality !== 'fast';
    const day = this.lighting === 'day';
    this.sun.visible = day;
    this.sun.castShadow = day && realistic;
    // HemisphereLight is raster-only; use the same environment fill in both PBR modes.
    this.fill.visible = !realistic;
    this.fill.color.setHex(day ? 0xffffff : 0x7699dd);
    this.fill.intensity = day ? 1.25 : 0.15;
    if (realistic) this.environment ??= skyEnvironment();
    this.scene.environment = realistic ? this.environment : null;
    this.scene.environmentIntensity = day ? 1.4 : 0.085;
  }

  invalidateScene() {
    this.dirty = true;
  }

  invalidateBackground() {
    this.backgroundDirty = true;
  }

  invalidateMaterials() {
    this.materialsDirty = true;
  }

  render(moved: boolean, interacting: boolean) {
    const tracer = this.tracer;
    // Performance falls back to raster while moving; Full keeps tracing (noisy, lower res).
    const full = this.quality === 'raytracingFull';
    const tracing = isRaytracing(this.quality) && (full || !interacting);
    if (tracer && tracing && this.trace !== 'unavailable') {
      try {
        if (this.dirty) {
          tracer.setScene(this.scene, this.camera);
          this.dirty = false;
        } else {
          if (this.materialsDirty) tracer.updateMaterials();
          if (this.backgroundDirty) tracer.updateEnvironment();
          if (this.lightsDirty) tracer.updateLights();
          if (moved || this.paused) tracer.updateCamera();
        }
        this.backgroundDirty = this.materialsDirty = this.lightsDirty = false;
        // The tracer tracks the drawing buffer (including the user-selected pixel ratio).
        const live = full && interacting;
        tracer.renderScale = live ? 0.5 : 1;
        tracer.tiles.set(live ? 1 : 2, live ? 1 : 2);
        tracer.renderDelay = full ? 0 : 160;
        const samples = Math.floor(tracer.samples);
        tracer.pausePathTracing = samples >= TRACE_SAMPLES;
        tracer.renderSample();
        if (samples < Math.floor(tracer.samples) || (samples === 0 && this.trace === 'active')) {
          this.report('active', Math.floor(tracer.samples));
        }
        this.paused = false;
        return;
      } catch {
        this.report('unavailable');
      }
    }
    this.paused = interacting;
    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    this.revision++;
    this.tracer?.dispose();
    this.environment?.dispose();
    this.sun.shadow.dispose();
  }
}
