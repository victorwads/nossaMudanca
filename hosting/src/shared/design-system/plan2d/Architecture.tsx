import type { Plan2DRoom, Plan2DWall } from './types';

function frame({ from, to }: Plan2DWall) {
  const dx = to[0] - from[0];
  const dz = to[1] - from[1];
  return {
    length: Math.hypot(dx, dz),
    transform: `translate(${from.join(' ')}) rotate(${(Math.atan2(dz, dx) * 180) / Math.PI})`,
  };
}

function Wall({ wall }: { wall: Plan2DWall }) {
  const { length, transform } = frame(wall);
  const thickness = wall.thickness ?? 0.12;
  const railingPath = `M 0 0 H ${length}`;
  return (
    <g transform={transform}>
      <rect
        y={-thickness / 2}
        width={length}
        height={thickness}
        className={`ds-plan2d__wall ds-plan2d__wall--${wall.kind ?? 'full'}`}
      />
      {wall.kind === 'railing' && (
        <path d={railingPath} className="ds-plan2d__railing" vectorEffect="non-scaling-stroke" />
      )}
    </g>
  );
}

function Openings({ wall }: { wall: Plan2DWall }) {
  const { length, transform } = frame(wall);
  const thickness = wall.thickness ?? 0.12;
  return (
    <g transform={transform}>
      {wall.openings?.map(({ type, offset, width }, i) => {
        const start = Math.min(length, offset);
        const end = Math.min(length, offset + width);
        const half = thickness / 2;
        if (end <= start) return null;
        const outline =
          type === 'window'
            ? `M ${start} ${-half} H ${end} V ${half} H ${start} Z M ${start} 0 H ${end}`
            : `M ${start} ${-half} V ${half} M ${end} ${-half} V ${half}`;
        return (
          <g key={i} className={`ds-plan2d__opening ds-plan2d__opening--${type}`}>
            <rect x={start} y={-half} width={end - start} height={thickness} />
            <path d={outline} vectorEffect="non-scaling-stroke" />
          </g>
        );
      })}
    </g>
  );
}

export function Architecture({ rooms }: { rooms: readonly Plan2DRoom[] }) {
  const walls = rooms.flatMap((room) =>
    (room.walls ?? []).map((wall, i) => ({ key: `${room.id}:${i}`, wall })),
  );
  const polygons = rooms.flatMap((room) => [
    ...(room.wallFootprints ?? []),
    ...(room.fixtures ?? []),
  ]);
  return (
    <g className="ds-plan2d__architecture" aria-hidden="true">
      {polygons.map((polygon, i) => (
        <polygon
          key={i}
          points={polygon.map(([x, z]) => `${x},${z}`).join(' ')}
          className="ds-plan2d__wall"
        />
      ))}
      {walls.map(({ key, wall }) => (
        <Wall key={key} wall={wall} />
      ))}
      {walls
        .filter(({ wall }) => wall.openings?.length)
        .map(({ key, wall }) => (
          <Openings key={key} wall={wall} />
        ))}
    </g>
  );
}
