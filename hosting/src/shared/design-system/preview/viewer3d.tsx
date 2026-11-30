import { Viewer3D } from '../viewer3d';

export function Viewer3DPreview() {
  return (
    <Viewer3D
      label="Example 3D viewer"
      height={240}
      quality="fast"
      loadingLabel="Loading scene"
      unavailableLabel="3D unavailable"
      boxes={[
        { id: 'box', position: [0, 0, 0], size: { width: 1, height: 1, depth: 1 }, label: 'Box' },
      ]}
    />
  );
}
