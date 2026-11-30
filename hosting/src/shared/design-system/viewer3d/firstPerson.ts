import { Euler, type PerspectiveCamera, Vector3 } from 'three';
import type { NavigationMode, Scene3DContent } from './types';
import { clearStep, collisionWalls, walkOrigin } from './walkGeometry';

const keys = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyQ',
  'KeyE',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
]);
export class FirstPerson {
  mode: NavigationMode = 'orbit';
  setStick(x: number, y: number) {
    this.stick.x = x;
    this.stick.y = y;
  }
  setLift(n: number) {
    this.stick.lift = n;
  }
  private readonly stick = { x: 0, y: 0, lift: 0 };
  private keys = new Set<string>();
  private drag: PointerEvent | null = null;
  private angles = new Euler(0, 0, 0, 'YXZ');
  private velocity = new Vector3();
  private walls: ReturnType<typeof collisionWalls> = [];
  private floor = 0;
  private area = '';
  private height = 1.75;
  private dirty = false;
  private readonly events = new AbortController();
  constructor(
    private camera: PerspectiveCamera,
    private canvas: HTMLCanvasElement,
  ) {
    const signal = this.events.signal;
    canvas.tabIndex = 0;
    canvas.addEventListener(
      'keydown',
      (e) => {
        if (this.mode !== 'orbit' && !e.ctrlKey && !e.metaKey && !e.altKey && keys.has(e.code)) {
          this.keys.add(e.code);
          e.preventDefault();
        }
      },
      { signal },
    );
    canvas.addEventListener('keyup', (e) => this.keys.delete(e.code), { signal });
    canvas.addEventListener('blur', this.stop, { signal });
    window.addEventListener('blur', this.stop, { signal });
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (this.mode === 'orbit' || e.button !== 0 || this.drag) return;
        this.drag = e;
        canvas.focus({ preventScroll: true });
        canvas.setPointerCapture(e.pointerId);
      },
      { signal },
    );
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (this.drag?.pointerId !== e.pointerId) return;
        this.look((e.clientX - this.drag.clientX) * 0.004, (e.clientY - this.drag.clientY) * 0.004);
        this.drag = e;
      },
      { signal },
    );
    canvas.addEventListener(
      'lostpointercapture',
      () => {
        this.drag = null;
      },
      { signal },
    );
  }
  private stop = () => {
    this.keys.clear();
    this.drag = null;
    this.stick.x = this.stick.y = this.stick.lift = 0;
  };
  dispose() {
    this.events.abort();
    this.stop();
  }
  setContent(content: Scene3DContent) {
    this.walls = collisionWalls(content);
  }
  configure(mode: NavigationMode, area: string, height: number, content: Scene3DContent) {
    const enter = mode !== this.mode;
    if (enter) {
      this.stop();
      this.angles.setFromQuaternion(this.camera.quaternion, 'YXZ');
    }
    if (mode === 'walk') {
      if (enter || area !== this.area) {
        const [x, y, z] = walkOrigin(content, area);
        this.floor = y;
        this.camera.position.set(x, y + height, z);
        this.angles.set(0, 0, 0, 'YXZ');
        this.camera.quaternion.setFromEuler(this.angles);
      }
      this.camera.position.y = this.floor + height;
    }
    this.height = height;
    this.mode = mode;
    this.area = area;
    this.dirty = true;
    if (enter && mode !== 'orbit') this.canvas.focus({ preventScroll: true });
  }
  private look(dx: number, dy: number) {
    this.angles.y -= dx;
    this.angles.x = Math.max(-1.5, Math.min(1.5, this.angles.x - dy));
    this.camera.quaternion.setFromEuler(this.angles);
    this.dirty = true;
  }
  update(seconds: number) {
    const dt = Math.min(0.05, Math.max(0, seconds));
    const axis = (pos: string, neg: string) =>
      Number(this.keys.has(pos)) - Number(this.keys.has(neg));
    const lookX = axis('ArrowRight', 'ArrowLeft'),
      lookY = axis('ArrowDown', 'ArrowUp');
    if (lookX || lookY) this.look(lookX * 1.5 * dt, lookY * 1.5 * dt);
    const v = this.velocity.set(
      axis('KeyD', 'KeyA') + this.stick.x,
      0,
      axis('KeyS', 'KeyW') + this.stick.y,
    );
    if (this.mode === 'fly') {
      v.applyQuaternion(this.camera.quaternion);
      v.y += axis('KeyE', 'KeyQ') + this.stick.lift;
    } else v.applyAxisAngle(this.camera.up, this.angles.y);
    const moved = this.dirty;
    this.dirty = false;
    if (v.lengthSq() < 0.000001) return moved;
    v.clampLength(0, 1).multiplyScalar(dt * (this.mode === 'walk' ? 1.7 : 3.5));
    const p = this.camera.position;
    if (this.mode === 'fly') p.add(v);
    else {
      if (clearStep(p.x + v.x, p.z, this.walls)) p.x += v.x;
      if (clearStep(p.x, p.z + v.z, this.walls)) p.z += v.z;
      p.y = this.floor + this.height;
    }
    return true;
  }
}
