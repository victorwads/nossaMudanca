import { lazy, Suspense } from 'react';
import type { Scene3DProps } from './types';
import './styles.css';

export type {
  FloorPoint,
  Scene3DBox,
  Scene3DContainer,
  Scene3DProps,
  Scene3DRoom,
  Size3,
  Vec3,
} from './types';

const SceneCanvas = lazy(() => import('./SceneCanvas'));

/**
 * Cena 3D genérica (three.js carregado sob demanda) com órbita, luz e grade.
 * Recebe primitivas prontas em metros: caixas, pisos de cômodos e contêineres em wireframe.
 */
export function Scene3D({ height = 420, loadingLabel, ...props }: Scene3DProps) {
  return (
    <div className="ds-scene3d" style={{ height }}>
      <Suspense fallback={<span className="ds-scene3d__status">{loadingLabel}</span>}>
        <SceneCanvas {...props} />
      </Suspense>
    </div>
  );
}
