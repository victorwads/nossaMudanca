import { Scene3D } from '../scene3d';

export function Scene3DPreview() {
  return (
    <Scene3D
      label="Example scene"
      height={240}
      loadingLabel="Loading scene"
      unavailableLabel="3D unavailable"
      boxes={[
        { id: 'box', position: [0, 0, 0], size: { width: 1, height: 1, depth: 1 }, label: 'Box' },
      ]}
    />
  );
}
