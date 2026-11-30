import * as THREE from 'three';
import type { WebGLPathTracer } from 'three-gpu-pathtracer';
import { studioEnvironment } from './surfaces';
import type { Viewer3DQuality } from './types';

export type TraceState = 'idle' | 'preparing' | 'active' | 'unavailable';

export class SceneQuality {
  private quality: Viewer3DQuality = 'fast';
  private environment: THREE.Texture | null = null;
  private tracer: WebGLPathTracer | null = null;
  private trace: TraceState = 'idle';
  private dirty = true;
  private paused = false;
  private revision = 0;
  private readonly bufferSize = new THREE.Vector2();
  private samples = 0;

  constructor(
    private readonly renderer: THREE.WebGLRenderer,
    private readonly scene: THREE.Scene,
    private readonly camera: THREE.PerspectiveCamera,
    private readonly sun: THREE.DirectionalLight,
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
    this.renderer.toneMapping = realistic ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    this.sun.castShadow = realistic;
    if (realistic) this.environment ??= studioEnvironment();
    this.scene.environment = realistic ? this.environment : null;
    this.scene.environmentIntensity = 0.8;
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        for (const material of [object.material as THREE.Material | THREE.Material[]].flat())
          material.needsUpdate = true;
      }
    });
    if (quality !== 'raytracing') {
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

  invalidateScene() {
    this.dirty = true;
  }

  render(moved: boolean, interacting: boolean) {
    const tracer = this.tracer;
    if (tracer && this.quality === 'raytracing' && this.trace !== 'unavailable' && !interacting) {
      try {
        if (this.dirty) {
          tracer.setScene(this.scene, this.camera);
          this.dirty = false;
        } else if (moved || this.paused) {
          tracer.updateCamera();
        }
        const size = this.renderer.getDrawingBufferSize(this.bufferSize);
        tracer.renderScale = Math.min(0.85, Math.sqrt(550_000 / (size.x * size.y)));
        const samples = Math.floor(tracer.samples);
        tracer.pausePathTracing = samples >= 96;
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
