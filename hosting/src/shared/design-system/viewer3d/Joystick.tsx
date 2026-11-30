import { useRef, type PointerEvent } from 'react';
import type { ViewerCopy as T } from './i18n/base';
interface Props {
  t: T;
  fly: boolean;
  onMove: (x: number, y: number) => void;
  onLift: (n: number) => void;
}
export function Joystick({ t, fly, onMove, onLift }: Props) {
  const pointer = useRef<number | null>(null);
  function move(e: PointerEvent<HTMLDivElement>) {
    if (pointer.current !== e.pointerId) return;
    const target = e.currentTarget,
      r = target.getBoundingClientRect();
    const dx = (e.clientX - r.left - r.width / 2) / (r.width * 0.36),
      dy = (e.clientY - r.top - r.height / 2) / (r.height * 0.36);
    const length = Math.max(1, Math.hypot(dx, dy));
    const x = dx / length,
      y = dy / length;
    target.style.setProperty('--stick-x', `${x * 23}px`);
    target.style.setProperty('--stick-y', `${y * 23}px`);
    onMove(x, y);
  }
  return (
    <div className="ds-scene3d__touch">
      <div
        className="ds-scene3d__stick"
        role="group"
        aria-label={t.joystick}
        onPointerDown={(e) => {
          if (pointer.current !== null) return;
          pointer.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          move(e);
        }}
        onPointerMove={move}
        onLostPointerCapture={(e) => {
          if (e.pointerId !== pointer.current) return;
          pointer.current = null;
          e.currentTarget.style.removeProperty('--stick-x');
          e.currentTarget.style.removeProperty('--stick-y');
          onMove(0, 0);
        }}
      >
        <i />
      </div>
      {fly && (
        <div className="ds-scene3d__lift">
          {([-1, 1] as const).map((n) => (
            <button
              key={n}
              type="button"
              title={n > 0 ? t.up : t.down}
              aria-label={n > 0 ? t.up : t.down}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                onLift(n);
              }}
              onLostPointerCapture={() => onLift(0)}
            >
              {n > 0 ? '↑' : '↓'}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
