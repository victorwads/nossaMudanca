import { useState } from 'react';
import { Plan2D, type Plan2DItem } from '../plan2d';

export function Plan2DPreview() {
  const [selected, setSelected] = useState<string | null>(null);
  const [items, setItems] = useState<Plan2DItem[]>([
    { id: 'table', x: 2, z: 1.5, width: 1, depth: 0.8, label: 'Table' },
  ]);
  return (
    <Plan2D
      label="Example floor plan"
      rotateLabel="Rotate item"
      height={260}
      rooms={[
        {
          id: 'room',
          name: 'Living room',
          points: [
            [0, 0],
            [4, 0],
            [4, 3],
            [0, 3],
          ],
        },
      ]}
      items={items}
      selectedId={selected}
      onSelect={setSelected}
      onMove={(id, x, z) =>
        setItems((current) => current.map((item) => (item.id === id ? { ...item, x, z } : item)))
      }
      onRotate={(id, rotation) =>
        setItems((current) =>
          current.map((item) => (item.id === id ? { ...item, rotation } : item)),
        )
      }
    />
  );
}
