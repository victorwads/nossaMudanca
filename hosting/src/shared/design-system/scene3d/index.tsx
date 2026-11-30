import { Viewer3D, type Scene3DProps } from '@design/viewer3d';

export type {
  FloorPoint,
  Scene3DBox,
  Scene3DContainer,
  Scene3DProps,
  Scene3DRoom,
  Size3,
  Vec3,
} from '@design/viewer3d';

/** Compatibilidade com cenas sem barra de ferramentas. */
export function Scene3D(props: Scene3DProps) {
  return <Viewer3D {...props} controls={false} visibility={{ names: true }} />;
}
