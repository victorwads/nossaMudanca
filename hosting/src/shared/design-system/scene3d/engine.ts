import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { contentBounds, framing, toRadians, wallSegments } from './geometry';
import type { Scene3DBox, Scene3DContainer, Scene3DContent, Scene3DRoom } from './types';

const SELECT_KEY = 'dsSelectId';
const SELECTED_COLOR = 0xff8a00;
const CLICK_TOLERANCE_PX = 5;

export interface SceneEngineOptions {
  background: string;
  onPick: (id: string | null) => void;
}

function disposeTree(root: THREE.Object3D) {
  root.traverse((object) => {
    const drawable = object as Partial<{
      geometry: THREE.BufferGeometry;
      material: THREE.Material | THREE.Material[];
    }>;
    drawable.geometry?.dispose();
    if (drawable.material) {
      const materials = Array.isArray(drawable.material) ? drawable.material : [drawable.material];
      for (const material of materials) {
        if ('map' in material && material.map instanceof THREE.Texture) material.map.dispose();
        material.dispose();
      }
    }
  });
  root.clear();
}

function labelSprite(text: string): THREE.Sprite {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const fontPx = 48;
  const font = `600 ${fontPx}px system-ui, sans-serif`;
  let width = 256;
  if (context) {
    context.font = font;
    width = Math.ceil(context.measureText(text).width) + 32;
  }
  canvas.width = width;
  canvas.height = fontPx + 24;
  if (context) {
    context.font = font;
    context.fillStyle = 'rgba(255,255,255,0.88)';
    context.beginPath();
    context.roundRect(0, 0, canvas.width, canvas.height, 16);
    context.fill();
    context.fillStyle = '#1b2420';
    context.textBaseline = 'middle';
    context.fillText(text, 16, canvas.height / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, depthWrite: false }));
  const heightM = 0.3;
  sprite.scale.set((heightM * canvas.width) / canvas.height, heightM, 1);
  sprite.renderOrder = 10;
  return sprite;
}

/** Motor three.js imperativo por trás do <Scene3D>: um por canvas, descartado no unmount. */
export class SceneEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(45, 1, 0.05, 500);
  private readonly controls: OrbitControls;
  private readonly content = new THREE.Group();
  private readonly helpers = new THREE.Group();
  private readonly raycaster = new THREE.Raycaster();
  private readonly observer: ResizeObserver;
  private boxTargets: THREE.Object3D[] = [];
  private roomTargets: THREE.Object3D[] = [];
  private lastContent: Scene3DContent = { boxes: [], rooms: [], containers: [] };
  private pointerStart: { x: number; y: number } | null = null;
  private fitted = false;

  constructor(
    private readonly host: HTMLElement,
    private readonly options: SceneEngineOptions,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'ds-scene3d__canvas';
    host.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(options.background);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8d8a7a, 1.6));
    const sun = new THREE.DirectionalLight(0xffffff, 1.8);
    sun.position.set(6, 12, 8);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight(0xffffff, 0.6);
    fill.position.set(-8, 6, -4);
    this.scene.add(fill);
    this.scene.add(this.helpers, this.content);

    this.camera.position.set(6, 6, 6);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;
    this.controls.maxPolarAngle = Math.PI / 2 - 0.02;

    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handlePointerUp);
    this.observer = new ResizeObserver(() => this.resize());
    this.observer.observe(host);
    this.resize();
    this.renderer.setAnimationLoop(() => {
      this.controls.update();
      this.renderer.render(this.scene, this.camera);
    });
  }

  setGrid(visible: boolean) {
    this.helpers.visible = visible;
  }

  setContent(content: Scene3DContent, selectedId: string | null) {
    disposeTree(this.content);
    this.boxTargets = [];
    this.roomTargets = [];
    this.lastContent = content;
    for (const room of content.rooms) this.addRoom(room, room.id === selectedId);
    for (const container of content.containers) this.addContainer(container);
    for (const box of content.boxes) this.addBox(box, box.id === selectedId);
    this.rebuildGround();
    if (!this.fitted && contentBounds(content)) this.fit();
  }

  /** Reenquadra a câmera no conteúdo atual. */
  fit() {
    const bounds = contentBounds(this.lastContent);
    if (!bounds) return;
    const { center, distance } = framing(bounds, this.camera.fov, this.camera.aspect);
    const target = new THREE.Vector3(...center);
    const direction = new THREE.Vector3(1, 0.9, 1.2).normalize();
    this.camera.position.copy(target).addScaledVector(direction, distance);
    this.camera.near = Math.max(0.01, distance / 200);
    this.camera.far = distance * 20;
    this.camera.updateProjectionMatrix();
    this.controls.target.copy(target);
    this.controls.update();
    this.fitted = true;
  }

  dispose() {
    this.renderer.setAnimationLoop(null);
    this.observer.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handlePointerUp);
    this.controls.dispose();
    disposeTree(this.content);
    disposeTree(this.helpers);
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  private resize() {
    const width = Math.max(1, this.host.clientWidth);
    const height = Math.max(1, this.host.clientHeight);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  private rebuildGround() {
    disposeTree(this.helpers);
    const bounds = contentBounds(this.lastContent);
    const span = bounds
      ? Math.max(bounds.max[0] - bounds.min[0], bounds.max[2] - bounds.min[2])
      : 10;
    const size = Math.ceil(span) + 4;
    const grid = new THREE.GridHelper(size, size, 0xb7c2bd, 0xdbe3df);
    if (bounds)
      grid.position.set(
        (bounds.min[0] + bounds.max[0]) / 2,
        -0.002,
        (bounds.min[2] + bounds.max[2]) / 2,
      );
    this.helpers.add(grid);
  }

  private addBox(box: Scene3DBox, selected: boolean) {
    const { width, height, depth } = box.size;
    const opacity = box.opacity ?? 1;
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const material = new THREE.MeshStandardMaterial({
      color: box.color ?? '#c8a27a',
      roughness: 0.8,
      transparent: opacity < 1,
      opacity,
      emissive: selected ? SELECTED_COLOR : 0x000000,
      emissiveIntensity: selected ? 0.35 : 0,
    });
    const mesh = new THREE.Mesh(geometry, material);
    const group = new THREE.Group();
    group.position.set(box.position[0], box.position[1], box.position[2]);
    group.rotation.y = -toRadians(box.rotation ?? 0);
    mesh.position.y = height / 2;
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(geometry),
      new THREE.LineBasicMaterial({ color: selected ? SELECTED_COLOR : 0x3d342b }),
    );
    edges.position.y = height / 2;
    group.add(mesh, edges);
    if (box.label) {
      const sprite = labelSprite(box.label);
      sprite.position.y = height + 0.25;
      group.add(sprite);
    }
    if (box.selectable) {
      mesh.userData[SELECT_KEY] = box.id;
      this.boxTargets.push(mesh);
    }
    this.content.add(group);
  }

  private addRoom(room: Scene3DRoom, selected: boolean) {
    if (room.points.length < 3) return;
    const elevation = room.elevation ?? 0;
    const shape = new THREE.Shape(room.points.map(([x, z]) => new THREE.Vector2(x, -z)));
    const floor = new THREE.Mesh(
      new THREE.ShapeGeometry(shape),
      new THREE.MeshStandardMaterial({
        color: room.color ?? '#e8e2d6',
        side: THREE.DoubleSide,
        roughness: 0.95,
        emissive: selected ? SELECTED_COLOR : 0x000000,
        emissiveIntensity: selected ? 0.2 : 0,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = elevation;
    this.content.add(floor);
    if (room.selectable) {
      floor.userData[SELECT_KEY] = room.id;
      this.roomTargets.push(floor);
    }
    const wallHeight = room.wallHeight ?? 0;
    if (wallHeight <= 0) return;
    const wallMaterial = new THREE.MeshStandardMaterial({ color: room.wallColor ?? '#f4f1ea' });
    wallSegments(room.points).forEach((segment, index) => {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(segment.length + 0.06, wallHeight, 0.06),
        index === 0 ? wallMaterial : wallMaterial.clone(),
      );
      wall.position.set(segment.center[0], elevation + wallHeight / 2, segment.center[1]);
      wall.rotation.y = segment.yaw;
      this.content.add(wall);
    });
  }

  private addContainer(container: Scene3DContainer) {
    const { width, height, depth } = container.size;
    const color = container.color ?? '#1f6f5c';
    const group = new THREE.Group();
    group.position.set(container.position[0], container.position[1], container.position[2]);
    group.rotation.y = -toRadians(container.rotation ?? 0);
    const box = new THREE.BoxGeometry(width, height, depth);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(box),
      new THREE.LineBasicMaterial({ color }),
    );
    box.dispose();
    edges.position.y = height / 2;
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(width, depth),
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.12,
        side: THREE.DoubleSide,
      }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = 0.001;
    group.add(edges, floor);
    this.content.add(group);
  }

  private readonly handlePointerDown = (event: PointerEvent) => {
    this.pointerStart = { x: event.clientX, y: event.clientY };
  };

  private readonly handlePointerUp = (event: PointerEvent) => {
    const start = this.pointerStart;
    this.pointerStart = null;
    if (!start) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > CLICK_TOLERANCE_PX) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const pointer = new THREE.Vector2(
      ((event.clientX - rect.left) / rect.width) * 2 - 1,
      -((event.clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(pointer, this.camera);
    const hit =
      this.raycaster.intersectObjects(this.boxTargets, false)[0] ??
      this.raycaster.intersectObjects(this.roomTargets, false)[0];
    const id: unknown = hit?.object.userData[SELECT_KEY];
    this.options.onPick(typeof id === 'string' ? id : null);
  };
}
