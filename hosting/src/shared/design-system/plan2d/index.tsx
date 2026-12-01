import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  fitViewBox,
  itemCorners,
  nextRotation,
  polygonArea,
  polygonCentroid,
  snapTo,
} from './geometry';
import type { Plan2DItem, Plan2DProps, Plan2DRoom } from './types';
import { Architecture } from './Architecture';
import './styles.css';

export type { Plan2DItem, Plan2DProps, Plan2DRoom, PlanPoint } from './types';

const EMPTY: readonly never[] = [];
const DRAG_TOLERANCE = 0.01;

interface DragState {
  id: string;
  pointerId: number;
  offsetX: number;
  offsetZ: number;
  x: number;
  z: number;
  moved: boolean;
}

function defaultFormatArea(squareMeters: number) {
  return `${squareMeters.toFixed(1)} m²`;
}

function RoomShape({
  room,
  fontSize,
  formatArea,
}: {
  room: Plan2DRoom;
  fontSize: number;
  formatArea: (squareMeters: number) => string;
}) {
  const [cx, cz] = polygonCentroid(room.points);
  const area = room.area ?? polygonArea(room.points);
  return (
    <g className="ds-plan2d__room">
      <polygon
        points={room.points.map(([x, z]) => `${x},${z}`).join(' ')}
        fill={room.color ?? 'var(--ds-color-surface)'}
        vectorEffect="non-scaling-stroke"
        className={[
          room.walls || room.wallFootprints?.length ? 'ds-plan2d__room--explicit' : '',
          room.highlighted ? 'ds-plan2d__room--highlighted' : '',
        ]
          .filter(Boolean)
          .join(' ')}
      />
      <text x={cx} y={cz} fontSize={fontSize} textAnchor="middle">
        {room.name ? <tspan className="ds-plan2d__room-name">{room.name}</tspan> : null}
        <tspan x={cx} dy={room.name ? fontSize * 1.2 : 0} className="ds-plan2d__room-area">
          {formatArea(area)}
        </tspan>
      </text>
    </g>
  );
}

/**
 * Planta 2D genérica em SVG: cômodos (nome e área) e móveis como retângulos girados.
 * Itens podem ser selecionados, arrastados (onMove ao soltar) e girados em 90° (onRotate).
 */
export function Plan2D({
  label,
  rotateLabel,
  rooms = EMPTY,
  items = EMPTY,
  selectedId = null,
  onSelect,
  onMove,
  onRotate,
  snap = 0.05,
  formatArea = defaultFormatArea,
  height = 420,
}: Plan2DProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const view = fitViewBox(rooms, items);
  const fontSize = Math.max(view.width, view.height) / 45;
  const keyStep = snap > 0 ? snap : 0.05;

  function toPlan(event: PointerEvent) {
    const matrix = svgRef.current?.getScreenCTM();
    if (!matrix) return null;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    return { x: point.x, z: point.y };
  }

  function startDrag(item: Plan2DItem, event: PointerEvent<SVGGElement>) {
    event.stopPropagation();
    onSelect?.(item.id);
    if (item.movable === false) return;
    const point = toPlan(event);
    if (!point) return;
    svgRef.current?.setPointerCapture(event.pointerId);
    setDrag({
      id: item.id,
      pointerId: event.pointerId,
      offsetX: point.x - item.x,
      offsetZ: point.z - item.z,
      x: item.x,
      z: item.z,
      moved: false,
    });
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    if (drag?.pointerId !== event.pointerId) return;
    const point = toPlan(event);
    if (!point) return;
    const x = snapTo(point.x - drag.offsetX, snap);
    const z = snapTo(point.z - drag.offsetZ, snap);
    if (x === drag.x && z === drag.z) return;
    setDrag({ ...drag, x, z, moved: true });
  }

  function endDrag(event: PointerEvent<SVGSVGElement>) {
    if (drag?.pointerId !== event.pointerId) return;
    const item = items.find((candidate) => candidate.id === drag.id);
    setDrag(null);
    if (!item || !drag.moved) return;
    if (Math.abs(item.x - drag.x) < DRAG_TOLERANCE && Math.abs(item.z - drag.z) < DRAG_TOLERANCE)
      return;
    onMove?.(item.id, drag.x, drag.z);
  }

  function rotate(item: Plan2DItem) {
    onRotate?.(item.id, nextRotation(item.rotation));
  }

  function handleKey(item: Plan2DItem, event: KeyboardEvent<SVGGElement>) {
    const movable = item.movable !== false;
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-keyStep, 0],
      ArrowRight: [keyStep, 0],
      ArrowUp: [0, -keyStep],
      ArrowDown: [0, keyStep],
    };
    const delta = moves[event.key];
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onSelect?.(item.id);
    } else if (movable && delta) {
      event.preventDefault();
      onMove?.(item.id, snapTo(item.x + delta[0], keyStep), snapTo(item.z + delta[1], keyStep));
    } else if (movable && (event.key === 'r' || event.key === 'R')) {
      event.preventDefault();
      rotate(item);
    }
  }

  const selected = items.find((item) => item.id === selectedId);
  const handle = (() => {
    if (!selected || selected.movable === false) return null;
    const shown = drag?.id === selected.id ? { ...selected, x: drag.x, z: drag.z } : selected;
    const corners = itemCorners(shown);
    const [hx, hz] = corners[1] ?? [shown.x, shown.z];
    return { item: selected, x: hx, z: hz, r: fontSize * 0.9 };
  })();

  return (
    <svg
      ref={svgRef}
      className={['ds-plan2d', drag?.moved ? 'ds-plan2d--dragging' : ''].filter(Boolean).join(' ')}
      style={{ height }}
      viewBox={[view.x, view.y, view.width, view.height].join(' ')}
      role="group"
      aria-label={label}
      onPointerDown={() => onSelect?.(null)}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={() => setDrag(null)}
    >
      {rooms.map((room) => (
        <RoomShape key={room.id} room={room} fontSize={fontSize} formatArea={formatArea} />
      ))}
      <Architecture rooms={rooms} />
      {items.map((item) => {
        const x = drag?.id === item.id ? drag.x : item.x;
        const z = drag?.id === item.id ? drag.z : item.z;
        const isSelected = item.id === selectedId;
        return (
          <g
            key={item.id}
            className={[
              'ds-plan2d__item',
              isSelected ? 'ds-plan2d__item--selected' : '',
              item.movable === false ? '' : 'ds-plan2d__item--movable',
            ]
              .filter(Boolean)
              .join(' ')}
            role="button"
            tabIndex={0}
            aria-label={item.label ?? item.id}
            aria-pressed={isSelected}
            onPointerDown={(event) => startDrag(item, event)}
            onKeyDown={(event) => handleKey(item, event)}
          >
            <rect
              x={-item.width / 2}
              y={-item.depth / 2}
              width={item.width}
              height={item.depth}
              transform={`translate(${x} ${z}) rotate(${item.rotation ?? 0})`}
              fill={item.color ?? '#c8a27a'}
              vectorEffect="non-scaling-stroke"
            />
            {item.label && (item.showLabel !== false || isSelected) ? (
              <text
                x={x}
                y={z}
                fontSize={fontSize * 0.8}
                textAnchor="middle"
                dominantBaseline="central"
              >
                {item.label}
              </text>
            ) : null}
          </g>
        );
      })}
      {handle ? (
        <g
          className="ds-plan2d__rotate"
          role="button"
          tabIndex={0}
          aria-label={rotateLabel}
          transform={`translate(${handle.x} ${handle.z})`}
          onPointerDown={(event) => {
            event.stopPropagation();
            rotate(handle.item);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            event.preventDefault();
            rotate(handle.item);
          }}
        >
          <title>{rotateLabel}</title>
          <circle r={handle.r} vectorEffect="non-scaling-stroke" />
          <path d={rotateIcon(handle.r * 0.55)} fill="none" vectorEffect="non-scaling-stroke" />
        </g>
      ) : null}
    </svg>
  );
}

/** Arco de ~270° com ponta de seta, centrado na origem. */
function rotateIcon(r: number) {
  const end = { x: 0, y: -r };
  const start = { x: -r, y: 0 };
  const head = r * 0.45;
  return [
    `M ${start.x} ${start.y}`,
    `A ${r} ${r} 0 1 0 ${end.x} ${end.y}`,
    `M ${end.x - head} ${end.y - head * 0.9}`,
    `L ${end.x} ${end.y}`,
    `L ${end.x - head * 0.9} ${end.y + head}`,
  ].join(' ');
}
