import type {
  CatalogMaterial,
  CatalogModel,
} from '../hosting/src/shared/catalog/types.ts';

type Vector = readonly [number, number, number];

export function modelThumbnail(
  model: CatalogModel,
  materials: readonly CatalogMaterial[],
) {
  const colors = new Map(materials.map(({ id, color }) => [id, color]));
  const slots = new Map(
    model.materialSlots.map(({ slot, defaultMaterialId }) => [
      slot,
      colors.get(defaultMaterialId),
    ]),
  );
  const { w, h, d } = model.defaultDims;
  const scale = 70 / Math.max(w + d, h + (w + d) * 0.4);
  const project = ([x, y, z]: Vector) => [
    48 + (x - z) * scale,
    68 + ((x + z) * 0.44 - y) * scale,
  ];
  const faces: {
    points: Vector[];
    depth: number;
    color: string;
    shade: number;
  }[] = [];
  for (const { center, size, slot } of model.parts ?? []) {
    const [x, y, z] = [center[0] * w, center[1] * h, center[2] * d];
    const [dx, dy, dz] = [
      (size.width * w) / 2,
      (size.height * h) / 2,
      (size.depth * d) / 2,
    ];
    const vertex = (a: number, b: number, c: number): Vector => [
      x + a * dx,
      y + b * dy,
      z + c * dz,
    ];
    const color = slots.get(slot) ?? '#a18a72';
    const face = (points: Vector[], shade: number) =>
      faces.push({
        points,
        shade,
        color,
        depth: points.reduce((sum, [x, y, z]) => sum + x + y * 0.68 + z, 0) / 4,
      });
    face(
      [vertex(-1, 1, -1), vertex(1, 1, -1), vertex(1, 1, 1), vertex(-1, 1, 1)],
      1,
    );
    face(
      [vertex(1, 1, -1), vertex(1, -1, -1), vertex(1, -1, 1), vertex(1, 1, 1)],
      0.67,
    );
    face(
      [vertex(-1, 1, 1), vertex(1, 1, 1), vertex(1, -1, 1), vertex(-1, -1, 1)],
      0.85,
    );
  }
  const polygons = faces
    .sort((a, b) => a.depth - b.depth)
    .map(({ points, color, shade }) => {
      const fill =
        '#' +
        (color.match(/[a-f0-9]{2}/gi) ?? [])
          .map((channel) =>
            Math.round(parseInt(channel, 16) * shade)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('');
      return `<polygon points="${points
        .map((point) =>
          project(point)
            .map((v) => v.toFixed(2))
            .join(','),
        )
        .join(' ')}" fill="${fill}" stroke="${fill}" stroke-width="0.4"/>`;
    })
    .join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96"><rect width="96" height="96" fill="#f5f7f6"/><ellipse cx="48" cy="73" rx="27" ry="8" fill="#e0e5e2"/>${polygons}</svg>`;
}
