import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { disposeTree } from './surfaces';
import type { Vec3, Viewer3DEnvironment, Viewer3DLighting } from './types';

const SKY_COLORS = { nature: 0xc9e0f0, urban: 0xcddce9 };
type Asset = Viewer3DEnvironment | 'grass' | 'facade';

/** Lightweight, world-space backdrops. Panorama stays fixed while the city masses parallax. */
export class SceneEnvironment {
  readonly buildings = new THREE.Group();
  private readonly assets = new Map<Asset, Promise<THREE.Texture | null>>();
  private readonly textures = new Set<THREE.Texture>();
  private disposed = false;
  private mode: Viewer3DEnvironment | undefined;
  private lighting: Viewer3DLighting = 'day';

  constructor(
    private readonly scene: THREE.Scene,
    private readonly background: string,
    private readonly invalidateBackground: () => void,
    private readonly invalidateMaterials: () => void,
  ) {}

  set(mode: Viewer3DEnvironment | undefined) {
    this.mode = mode;
    this.updateBackground();
  }

  setLighting(lighting: Viewer3DLighting) {
    this.lighting = lighting;
    this.updateBackground();
  }

  private updateBackground() {
    const { mode, lighting } = this;
    const day = lighting === 'day';
    this.scene.backgroundIntensity = 1;
    this.scene.background = new THREE.Color(
      day ? (mode ? SKY_COLORS[mode] : this.background) : 0x161d2b,
    );
    this.invalidateBackground();
    if (!mode) return;
    void this.texture(mode).then((texture) => {
      if (!texture || this.disposed || this.mode !== mode || this.lighting !== lighting) return;
      texture.mapping = THREE.EquirectangularReflectionMapping;
      this.scene.background = texture;
      this.scene.backgroundIntensity = day ? 1 : 0.028;
      this.invalidateBackground();
    });
  }

  rebuildCity(center: Vec3, radius: number, groundY: number) {
    disposeTree(this.buildings, this.textures);
    if (this.mode !== 'urban') return;
    const unit = Math.max(radius, 1);
    let seed = 31459;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let layer = 0; layer < 5; layer++) {
      const distance = unit * (2.35 + layer * 1.8);
      const count = 5 + layer * 2;
      const spacing = (distance * 2) / count;
      const haze = layer / 6;
      const bases = [0xb0beca, 0xbcbbb5, 0x8b9eae, 0xc8af9c, 0xc1c6c7];
      const colors = bases.map((color) =>
        new THREE.Color(color).lerp(new THREE.Color(0xdce7f3), haze),
      );
      const boxes: THREE.BoxGeometry[] = [];
      for (let side = 0; side < 4; side++) {
        for (let i = 0; i < count; i++) {
          const along = (i + 0.25 + rand() * 0.5) * spacing - distance;
          const width = spacing * (0.36 + rand() * 0.39);
          const height = unit * (0.46 + rand() * 1.4 + layer * 0.36);
          const geometry = new THREE.BoxGeometry(width, height, width * (0.22 + rand() * 0.28));
          const sideAngle = (side * Math.PI) / 2;
          geometry.translate(along, height / 2, distance + rand() * unit * 0.38);
          geometry.rotateY(sideAngle);
          geometry.translate(center[0], groundY, center[2]);
          const tint = colors[Math.floor(rand() * colors.length)] ?? new THREE.Color(0xb0beca);
          const positions = geometry.getAttribute('position');
          // The path tracer packs colors together with generated RGBA colors on untinted meshes.
          const rgba = new Float32Array(positions.count * 4);
          const color = [tint.r, tint.g, tint.b, 1];
          for (let vertex = 0; vertex < positions.count; vertex++) rgba.set(color, vertex * 4);
          geometry.setAttribute('color', new THREE.BufferAttribute(rgba, 4));
          boxes.push(geometry);
        }
      }
      const skyline = mergeGeometries(boxes);
      boxes.forEach((box) => box.dispose());
      const surface = new THREE.MeshStandardMaterial({ roughness: 1, vertexColors: true });
      const mesh = new THREE.Mesh(skyline, surface);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.buildings.add(mesh);
      void this.texture('facade').then((texture) => {
        if (!texture || this.disposed || mesh.parent !== this.buildings) return;
        surface.map = texture;
        surface.needsUpdate = true;
        this.invalidateMaterials();
      });
    }
  }

  texture(asset: Asset) {
    let pending = this.assets.get(asset);
    if (!pending) {
      pending = new THREE.TextureLoader()
        .loadAsync(`${import.meta.env.BASE_URL}environments/${asset}.webp`)
        .then((texture) => {
          if (this.disposed) {
            texture.dispose();
            return null;
          }
          texture.colorSpace = THREE.SRGBColorSpace;
          if (asset === 'grass') {
            texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
            texture.anisotropy = 4;
          }
          this.textures.add(texture);
          return texture;
        })
        .catch(() => null);
      this.assets.set(asset, pending);
    }
    return pending;
  }

  disposeGround(group: THREE.Group) {
    disposeTree(group, this.textures);
  }

  dispose() {
    this.disposed = true;
    disposeTree(this.buildings, this.textures);
    this.textures.forEach((texture) => texture.dispose());
    this.textures.clear();
    this.assets.clear();
  }
}
