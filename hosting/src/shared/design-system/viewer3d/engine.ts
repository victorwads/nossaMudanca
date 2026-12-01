import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { buildArchitecture } from './architecture';
import { AutoExposure } from './exposure';
import { SceneEnvironment } from './environment';
import { contentBounds, firstPersonFov, framing, toRadians, wallSegments } from './geometry';
import { FirstPerson } from './firstPerson';
import { RoomLights } from './lighting';
import { PlanarMirror } from './planarMirror';
import type { NavigationMode, CameraPreset } from './types';
import { labelSprite } from './labels';
import { fitModel, proceduralModel } from './models';
import { SceneQuality, type TraceState } from './quality';
import { disposeTree, MATERIAL_MAPS, physicalSurface } from './surfaces';
import type {
  Scene3DBox,
  Scene3DContainer,
  Scene3DContent,
  Scene3DRoom,
  Vec3,
  Viewer3DEnvironment,
  Viewer3DLighting,
  Viewer3DMaterial,
  Viewer3DModel,
  Viewer3DQuality,
  Viewer3DVisibility,
  Viewer3DWallMode,
} from './types';

const SELECT_KEY = 'dsSelectId';
const CLICK_TOLERANCE_PX = 5;

interface SceneEngineOptions {
  background: string;
  onPick: (id: string | null) => void;
  onHover: (id: string | null) => void;
  onTrace: (state: TraceState, samples?: number) => void;
}

export class SceneEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.05, 500);
  readonly firstPerson: FirstPerson;
  private readonly mirror = new PlanarMirror();
  private mirrorDirty = true;
  private capture: ((blob: Blob | null) => void) | null = null;
  private readonly controls: OrbitControls;
  private readonly content = new THREE.Group();
  private readonly architecture = new THREE.Group();
  private wallMode: Viewer3DWallMode = 'half';
  private ceiling = false;
  private readonly grid = new THREE.Group();
  private readonly ground = new THREE.Group();
  private readonly backdrop: SceneEnvironment;
  private environment: Viewer3DEnvironment | undefined;
  private showGrid = true;
  private readonly overlay = new THREE.Scene();
  private readonly labels = new THREE.Group();
  private readonly selection = new THREE.Group();
  private readonly outlines = new THREE.Group();
  private readonly quality: SceneQuality;
  private readonly roomLights = new RoomLights();
  private readonly fill = new THREE.HemisphereLight(0xffffff, 0x8d8a7a, 1.25);
  private lighting: Viewer3DLighting = 'day';
  private interiorLights = true;
  private readonly exposure: AutoExposure;
  private readonly sun = new THREE.DirectionalLight(0xffffff, 2.1);
  private readonly raycaster = new THREE.Raycaster();
  private readonly observer: ResizeObserver;
  private readonly targets = new Map<string, THREE.Object3D>();
  private readonly objects = new Map<string, THREE.Object3D>();
  private readonly textures = new Map<string, Promise<THREE.Texture | null>>();
  private readonly ownedTextures = new Set<THREE.Texture>();
  private lastContent: Scene3DContent = { boxes: [], rooms: [], containers: [] };
  private pointerStart: { id: number; x: number; y: number } | null = null;
  private selectedId: string | null = null;
  private hoverId: string | null = null;
  private fitted = false;
  private revision = 0;
  private disposed = false;
  private interacting = false;
  private resized = true;
  private mode: Viewer3DQuality = 'fast';

  constructor(
    private readonly host: HTMLElement,
    private readonly options: SceneEngineOptions,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    const canvas = this.renderer.domElement;
    canvas.className = 'ds-scene3d__canvas';
    host.appendChild(canvas);

    this.scene.background = new THREE.Color(options.background);
    this.scene.add(this.fill, this.roomLights.fittings, this.roomLights.lights);
    this.sun.position.set(6, 12, 8);
    this.sun.shadow.mapSize.set(1024, 1024);
    this.sun.shadow.normalBias = 0.025;
    this.scene.add(this.sun, this.sun.target, this.content, this.grid, this.ground);
    this.scene.add(this.architecture);
    this.overlay.add(this.labels, this.selection, this.outlines);
    this.quality = new SceneQuality(
      this.renderer,
      this.scene,
      this.camera,
      this.sun,
      this.fill,
      options.onTrace,
    );

    this.exposure = new AutoExposure(this.renderer);
    this.backdrop = new SceneEnvironment(
      this.scene,
      options.background,
      () => this.quality.invalidateBackground(),
      () => this.quality.invalidateMaterials(),
    );
    this.scene.add(this.backdrop.buildings);
    this.camera.position.set(6, 6, 6);
    this.controls = new OrbitControls(this.camera, canvas);
    this.firstPerson = new FirstPerson(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;
    this.controls.touches.TWO = THREE.TOUCH.DOLLY_PAN;
    this.controls.addEventListener('start', () => {
      this.interacting = true;
    });
    this.controls.addEventListener('end', () => {
      this.interacting = false;
    });

    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerleave', this.handlePointerCancel);
    canvas.addEventListener('pointercancel', this.handlePointerCancel);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    let previous = performance.now();
    this.renderer.setAnimationLoop((now) => {
      const dt = (now - previous) / 1000;
      previous = now;
      const moved =
        (this.controls.enabled ? this.controls.update() : this.firstPerson.update(dt)) ||
        this.resized;
      if (this.mode === 'realistic') {
        if (this.mirrorDirty) {
          this.mirror.scan(this.content);
          this.mirrorDirty = false;
        }
        this.mirror.update(this.camera);
      }
      this.resized = false;
      this.renderer.toneMappingExposure = this.exposure.update(this.scene, this.camera, now, dt);
      const exposure = this.renderer.toneMappingExposure.toFixed(2);
      if (this.host.dataset.exposure !== exposure) this.host.dataset.exposure = exposure;
      this.quality.render(moved, this.interacting || (!this.controls.enabled && moved));
      this.renderer.autoClear = false;
      this.renderer.clearDepth();
      this.renderer.render(this.overlay, this.camera);
      this.renderer.autoClear = true;
      if (this.capture) {
        const done = this.capture;
        this.capture = null;
        try {
          canvas.toBlob(done);
        } catch {
          done(null);
        }
      }
    });
  }

  setGrid(visible: boolean) {
    this.showGrid = visible;
    this.grid.visible = visible && this.environment === undefined;
  }

  setEnvironment(environment?: Viewer3DEnvironment) {
    if (this.environment === environment) return;
    this.environment = environment;
    this.backdrop.set(environment);
    this.setGrid(this.showGrid);
    this.rebuildGround();
    this.quality.invalidateScene();
  }

  setQuality(quality: Viewer3DQuality) {
    if (this.mode !== quality) {
      this.mirror.clear();
      this.mirrorDirty = true;
    }
    this.mode = quality;
    this.quality.set(quality);
    this.ground.visible = this.environment !== undefined || quality !== 'fast';
    this.content.traverse(this.applyQualityToMesh);
    this.architecture.traverse(this.applyQualityToMesh);
  }

  setLighting(lighting: Viewer3DLighting) {
    if (this.lighting === lighting) return;
    this.lighting = lighting;
    this.roomLights.set(lighting, this.wallMode === 'full' && this.ceiling);
    this.backdrop.setLighting(lighting);
    this.quality.setLighting(lighting);
  }

  setInteriorLights(on: boolean) {
    if (this.interiorLights === on) return;
    this.interiorLights = on;
    this.roomLights.set(this.lighting, this.wallMode === 'full' && this.ceiling, on);
    this.quality.setLighting(this.lighting);
  }

  setArchitecture(mode: Viewer3DWallMode, ceiling: boolean) {
    if (this.wallMode === mode && this.ceiling === ceiling) return;
    this.wallMode = mode;
    this.ceiling = ceiling;
    this.roomLights.set(this.lighting, mode === 'full' && ceiling);
    this.rebuildArchitecture();
  }

  private rebuildArchitecture() {
    disposeTree(this.architecture);
    this.architecture.add(buildArchitecture(this.lastContent.rooms, this.wallMode, this.ceiling));
    this.architecture.traverse(this.applyQualityToMesh);
    this.quality.invalidateScene();
  }

  setContent(content: Scene3DContent) {
    this.mirror.clear();
    this.mirrorDirty = true;
    const revision = ++this.revision;
    disposeTree(this.outlines);
    disposeTree(this.content, this.ownedTextures);
    this.disposeTextures();
    this.targets.clear();
    this.objects.clear();
    this.setHover(null);
    this.lastContent = content;
    this.roomLights.rebuild(content.rooms);
    for (const room of content.rooms) this.addRoom(room);
    this.rebuildArchitecture();
    for (const container of content.containers) this.addContainer(container);
    for (const box of content.boxes) this.addBox(box);
    for (const model of content.models ?? []) void this.addModel(model, revision);
    this.rebuildGround();
    this.updateHighlight();
    this.quality.invalidateScene();
    if (!this.fitted) this.fit();
  }

  setLabels(visibility: Viewer3DVisibility, selectedId: string | null) {
    this.selectedId = selectedId;
    disposeTree(this.labels);
    for (const volume of [
      ...this.lastContent.boxes,
      ...(this.lastContent.models ?? []),
      ...this.lastContent.containers,
    ]) {
      const area = this.lastContent.containers.includes(volume);
      const selectedLabel =
        'selectedLabel' in volume &&
        volume.id === selectedId &&
        typeof volume.selectedLabel === 'string'
          ? volume.selectedLabel
          : undefined;
      this.addLabel(
        [volume.position[0], volume.position[1] + volume.size.height + 0.24, volume.position[2]],
        (area ? visibility.areaNames : visibility.names) ? volume.label : selectedLabel,
        visibility.dimensions ? volume.dimensionsLabel : undefined,
      );
    }
    for (const room of this.lastContent.rooms) {
      if (room.points.length < 3) continue;
      const [x, z] = room.points.reduce<readonly [number, number]>(
        ([a, b], [x, z]) => [a + x, b + z],
        [0, 0],
      );
      this.addLabel(
        [x / room.points.length, (room.elevation ?? 0) + 0.16, z / room.points.length],
        visibility.areaNames ? room.label : undefined,
        visibility.dimensions ? room.dimensionsLabel : undefined,
      );
    }
    this.updateHighlight();
  }

  setNavigation(mode: NavigationMode, height: number) {
    const back = mode === 'orbit' && !this.controls.enabled;
    this.controls.enabled = mode === 'orbit';
    this.firstPerson.configure(mode, height, this.lastContent);
    this.applyFov();
    if (back) this.fit();
  }
  setAccessibleLabel(label: string) {
    this.renderer.domElement.setAttribute('aria-label', label);
  }
  setResolution(scale: number) {
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * scale);
    this.resize();
  }
  snapshot() {
    this.capture?.(null);
    return new Promise<Blob | null>((resolve) => {
      this.capture = resolve;
    });
  }
  fit(preset: CameraPreset = 'iso') {
    if (!this.controls.enabled) return;
    const bounds = contentBounds(this.lastContent);
    if (!bounds) return;
    const { center, distance } = framing(bounds, this.camera.fov, this.camera.aspect);
    const target = new THREE.Vector3(...center);
    const directions: Record<CameraPreset, Vec3> = {
      iso: [1, 0.9, 1.2],
      front: [0, 0.03, 1],
      side: [1, 0.03, 0],
      top: [0, 1, 0.0001],
    };
    this.camera.position
      .copy(target)
      .addScaledVector(new THREE.Vector3(...directions[preset]).normalize(), distance);
    this.camera.near = Math.max(0.01, distance / 200);
    this.camera.far = Math.max(500, distance * 30);
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(target);
    this.controls.update();
    this.resized = this.fitted = true;
  }

  dispose() {
    this.disposed = true;
    this.mirror.clear();
    this.firstPerson.dispose();
    this.capture?.(null);
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    const canvas = this.renderer.domElement;
    canvas.removeEventListener('pointerdown', this.handlePointerDown);
    canvas.removeEventListener('pointerup', this.handlePointerUp);
    canvas.removeEventListener('pointermove', this.handlePointerMove);
    canvas.removeEventListener('pointerleave', this.handlePointerCancel);
    canvas.removeEventListener('pointercancel', this.handlePointerCancel);
    this.controls.dispose();
    this.quality.dispose();
    this.exposure.dispose();
    disposeTree(this.content, this.ownedTextures);
    disposeTree(this.overlay);
    disposeTree(this.architecture);
    disposeTree(this.grid);
    this.backdrop.disposeGround(this.ground);
    this.backdrop.dispose();
    this.roomLights.dispose();
    this.disposeTextures();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    canvas.remove();
  }

  private resize() {
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.applyFov();
    this.resized = true;
  }

  /** Orbit keeps a tele-like 45°; first person widens to a human-like field of view. */
  private applyFov() {
    this.camera.fov = this.controls.enabled ? 45 : firstPersonFov(this.camera.aspect);
    this.camera.updateProjectionMatrix();
    this.resized = true;
  }

  private rebuildGround() {
    disposeTree(this.grid);
    this.backdrop.disposeGround(this.ground);
    const bounds = contentBounds(this.lastContent);
    const { center, radius } = bounds
      ? framing(bounds, 45, 1)
      : { center: [0, 0, 0] as const, radius: 5 };
    const size = Math.ceil(radius * 2) + 3;
    const y = Math.min(bounds?.min[1] ?? 0, 0) - 0.012;
    const grid = new THREE.GridHelper(size, Math.min(size, 100), 0xb7c2bd, 0xdbe3df);
    grid.position.set(center[0], y + 0.001, center[2]);
    this.grid.add(grid);
    const environment = this.environment;
    const extent = environment ? Math.max(radius, 1) * 28 : size;
    const surface = new THREE.MeshStandardMaterial({
      color:
        environment === 'nature'
          ? 0x78934e
          : environment === 'urban'
            ? 0xaeb6b9
            : this.options.background,
      roughness: 1,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(extent, extent), surface);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(center[0], y, center[2]);
    floor.receiveShadow = true;
    this.ground.add(floor);
    this.ground.visible = environment !== undefined || this.mode !== 'fast';
    if (environment === 'nature') {
      void this.backdrop.texture('grass').then((texture) => {
        if (!texture || this.disposed || floor.parent !== this.ground) return;
        texture.repeat.setScalar(extent / 2);
        surface.color.set(0xd5dfbc);
        surface.map = texture;
        surface.needsUpdate = true;
        this.quality.invalidateMaterials();
      });
    }
    this.backdrop.rebuildCity(center, radius, y);
    this.sun.target.position.set(center[0], center[1], center[2]);
    this.sun.position
      .copy(this.sun.target.position)
      .add(new THREE.Vector3(0.8, 1.9, 1.2).multiplyScalar(radius));
    const shadow = this.sun.shadow.camera;
    Object.assign(shadow, {
      left: -size / 2,
      right: size / 2,
      bottom: -size / 2,
      top: size / 2,
      near: 0.01,
      far: radius * 5,
    });
    shadow.updateProjectionMatrix();
  }

  private addLabel(position: Vec3, name?: string, dimensions?: string) {
    const texts = [name, dimensions].filter((text): text is string => Boolean(text));
    texts.forEach((text, index) => {
      const sprite = labelSprite(text);
      sprite.position.set(
        position[0],
        position[1] + (texts.length - index - 1) * 0.31,
        position[2],
      );
      this.labels.add(sprite);
    });
  }

  private applyQualityToMesh = (object: THREE.Object3D) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.castShadow = object.receiveShadow = this.mode !== 'fast';
  };

  private material(color: string, opacity = 1, spec?: Viewer3DMaterial) {
    const material = physicalSurface(color, opacity, spec);
    for (const key of MATERIAL_MAPS) {
      const url = spec?.maps?.[key];
      if (!url) continue;
      const cacheKey = `${key === 'map' ? 'srgb' : 'linear'}:${url}`;
      const revision = this.revision;
      let pending = this.textures.get(cacheKey);
      if (!pending) {
        pending = new THREE.TextureLoader()
          .loadAsync(url)
          .then((texture) => {
            if (this.disposed || this.revision !== revision) {
              texture.dispose();
              return null;
            }
            texture.colorSpace = key === 'map' ? THREE.SRGBColorSpace : THREE.NoColorSpace;
            texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
            texture.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
            this.ownedTextures.add(texture);
            return texture;
          })
          .catch(() => null);
        this.textures.set(cacheKey, pending);
      }
      void pending.then((texture) => {
        if (!texture || this.disposed || this.revision !== revision) return;
        material[key] = texture;
        material.needsUpdate = true;
        this.quality.invalidateMaterials();
      });
    }
    return material;
  }

  private disposeTextures() {
    for (const texture of this.ownedTextures) texture.dispose();
    this.ownedTextures.clear();
    this.textures.clear();
  }

  private register(
    item: { id: string; selectable?: boolean },
    group: THREE.Object3D,
    target = group,
  ) {
    this.objects.set(item.id, group);
    if (item.selectable) {
      target.userData[SELECT_KEY] = item.id;
      this.targets.set(item.id, target);
    }
    group.traverse(this.applyQualityToMesh);
    this.content.add(group);
  }

  private volumeGroup(item: Pick<Scene3DBox, 'position' | 'rotation'>) {
    const group = new THREE.Group();
    group.position.set(...item.position);
    group.rotation.y = -toRadians(item.rotation ?? 0);
    return group;
  }

  private addBox(item: Scene3DBox) {
    const { width, height, depth } = item.size;
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const mesh = new THREE.Mesh(
      geometry,
      this.material(item.color ?? '#c8a27a', item.opacity, item.material),
    );
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({ color: 0x3d342b }),
    );
    edges.position.y = mesh.position.y = height / 2;
    const group = this.volumeGroup(item);
    group.add(mesh, edges);
    this.register(item, group, mesh);
    return group;
  }

  private async addModel(model: Viewer3DModel, revision: number) {
    const placeholder = this.addBox(model);
    const current = () => !this.disposed && revision === this.revision;
    let input: THREE.Object3D | undefined;
    try {
      const materialFor = (slot: string) =>
        this.material(
          model.color ?? '#c8a27a',
          model.opacity,
          model.materialSlots?.[slot] ?? model.material,
        );
      if (model.source.type === 'procedural') {
        input = await proceduralModel(model.source.parts, (slot) =>
          current() ? materialFor(slot) : physicalSurface('#ffffff', 1),
        );
      } else {
        const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
        if (!current()) return;
        input = (await new GLTFLoader().loadAsync(model.source.url)).scene;
        if (current()) {
          const replaced = new THREE.Group();
          const originals = new Set<THREE.Material>();
          const retained = new Set<THREE.Material>();
          input.traverse((object) => {
            if (!(object instanceof THREE.Mesh)) return;
            const mats = object.material as THREE.Material | THREE.Material[];
            const next = [mats].flat().map((material) => {
              if (!model.materialSlots?.[material.name] && !model.material) {
                retained.add(material);
                return material;
              }
              originals.add(material);
              return materialFor(material.name);
            });
            object.material = Array.isArray(mats) ? next : (next[0] ?? mats);
          });
          for (const material of originals) {
            if (!retained.has(material))
              replaced.add(new THREE.Mesh(new THREE.BufferGeometry(), material));
          }
          // glTF may share images between replaced and retained materials; release when unloading.
          replaced.visible = false;
          input.add(replaced);
        }
      }
      if (!current()) {
        disposeTree(input, this.ownedTextures);
        return;
      }
      const fitted = fitModel(input, model.size);
      if (!fitted) {
        disposeTree(input, this.ownedTextures);
        return;
      }
      this.mirror.clear();
      this.mirrorDirty = true;
      placeholder.removeFromParent();
      disposeTree(placeholder, this.ownedTextures);
      const group = this.volumeGroup(model);
      group.add(fitted);
      this.register(model, group);
      this.updateHighlight();
      this.quality.invalidateScene();
    } catch {
      if (input) disposeTree(input, this.ownedTextures);
      // If the asset is unavailable or invalid, the bounding box is still useful offline.
    }
  }

  private addRoom(room: Scene3DRoom) {
    if (room.points.length < 3) return;
    const elevation = room.elevation ?? 0;
    const group = new THREE.Group();
    const shape = new THREE.Shape(room.points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const floor = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({
        color: room.color ?? '#e8e2d6',
        side: THREE.DoubleSide,
        roughness: 0.95,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = elevation;
    group.add(floor);
    const wallHeight = room.architecture ? 0 : (room.wallHeight ?? 0);
    if (wallHeight > 0) {
      const material = new THREE.MeshStandardMaterial({ color: room.wallColor ?? '#f4f1ea' });
      for (const segment of wallSegments(room.points)) {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(segment.length + 0.06, wallHeight, 0.06),
          material,
        );
        wall.position.set(segment.center[0], elevation + wallHeight / 2, segment.center[1]);
        wall.rotation.y = segment.yaw;
        group.add(wall);
      }
    }
    this.register(room, group, floor);
  }

  private addContainer(item: Scene3DContainer) {
    const { width, height, depth } = item.size;
    const color = item.color ?? '#1f6f5c';
    const group = this.volumeGroup(item);
    const box = new THREE.BoxGeometry(width, height, depth);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(box),
      new THREE.LineBasicMaterial({ color }),
    );
    box.dispose();
    edges.position.y = height / 2;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshStandardMaterial({
        color,
        transparent: true,
        opacity: 0.25,
        side: THREE.DoubleSide,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.001;
    group.add(floor);
    const outline = this.volumeGroup(item);
    outline.add(edges);
    this.outlines.add(outline);
    this.register(item, group, floor);
  }

  private pick(event: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.scene.updateMatrixWorld();
    this.camera.updateMatrixWorld();
    this.raycaster.setFromCamera(pointer, this.camera);
    for (const hit of this.raycaster.intersectObjects(
      [...this.targets.values(), this.architecture],
      true,
    )) {
      for (let object: THREE.Object3D | null = hit.object; object; object = object.parent) {
        if (object === this.architecture) return null;
        const id: unknown = object.userData[SELECT_KEY];
        if (typeof id === 'string') return id;
      }
    }
    return null;
  }

  private updateHighlight() {
    disposeTree(this.selection);
    for (const [id, color] of [
      [this.selectedId, 0xff8a00],
      [this.hoverId, 0x22a287],
    ] as const) {
      if (!id || (id === this.selectedId && color === 0x22a287)) continue;
      const object = this.objects.get(id);
      if (!object) continue;
      const container = this.lastContent.containers.find((item) => item.id === id);
      const bounds = new THREE.Box3().setFromObject(object).expandByScalar(0.012);
      if (container) bounds.max.y += container.size.height;
      const helper = new THREE.Box3Helper(bounds, color);
      (helper.material as THREE.Material).toneMapped = false;
      this.selection.add(helper);
    }
  }

  private setHover(id: string | null) {
    if (this.hoverId === id) return;
    this.hoverId = id;
    this.renderer.domElement.style.cursor = id ? 'pointer' : '';
    this.options.onHover(id);
    this.updateHighlight();
  }

  private readonly handlePointerDown = (event: PointerEvent) => {
    this.pointerStart =
      event.button === 0 && event.isPrimary
        ? { id: event.pointerId, x: event.clientX, y: event.clientY }
        : null;
    this.setHover(null);
  };

  private readonly handlePointerUp = (event: PointerEvent) => {
    const start = this.pointerStart;
    this.pointerStart = null;
    if (
      start?.id !== event.pointerId ||
      Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_TOLERANCE_PX
    )
      return;
    this.options.onPick(this.pick(event));
  };

  private readonly handlePointerMove = (event: PointerEvent) => {
    if (event.buttons === 0 && event.pointerType === 'mouse') this.setHover(this.pick(event));
  };

  private readonly handlePointerCancel = () => {
    this.pointerStart = null;
    this.setHover(null);
  };
}
