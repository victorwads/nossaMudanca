import { useMemo, useState } from 'react';
import { splitVolumes, styledVolume, useCatalog } from '@/shared/catalog';
import type { FloorPoint, Viewer3DRoom } from '@design/viewer3d';
import { packingPaths } from '@/modules/boxes';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from '@/modules/moves';
import { furnitureColor, roomColor, roomPoints, toCm, toViewRotation } from '../models/plan';
import { usePlanSession } from '../context/planSession';
import { planningPaths } from '../paths';
import { warningTexts } from './warningText';

const WALL_HEIGHT = 2.5;
const planPoint = ({ x, y }: { x: number; y: number }): FloorPoint => [x, y];

/** Aba 3D: cômodos e móveis como volumes; tocar num móvel mostra os detalhes. */
export function useFloor3DViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.apartment.planning);
  const { plan, objects, boxById, editBox, editingBox, warnings } = usePlanSession();
  const { current: move, local } = useMoves();
  const { state: catalog } = useCatalog(
    local
      ? undefined
      : move?.id && plan.furniture.some(({ modelId }) => modelId)
        ? move.id
        : undefined,
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rooms = useMemo<Viewer3DRoom[]>(
    () =>
      plan.rooms.map((room) => ({
        id: room.id,
        label: room.name,
        points: roomPoints(room),
        color: roomColor(room),
        architecture: {
          height: room.wallHeight ?? WALL_HEIGHT,
          ...(room.ceilingHeight !== undefined ? { ceilingHeight: room.ceilingHeight } : {}),
          walls: room.walls?.map(({ id, a, b, kind, thickness, height, railing }) => ({
            from: planPoint(a),
            to: planPoint(b),
            kind,
            thickness,
            height,
            railing,
            openings:
              id === undefined ? undefined : room.openings?.filter(({ wallId }) => wallId === id),
          })),
          fixtures: room.fixtures?.map(({ outline, height, elevation, kind }) => ({
            outline: outline.map(planPoint),
            height,
            elevation,
            kind,
          })),
          wallFootprints: room.wallFootprints?.map((path) => path.map(planPoint)),
        },
      })),
    [plan.rooms],
  );
  const scene = useMemo(
    () =>
      splitVolumes(
        objects.furniture.map((item) =>
          styledVolume(
            {
              id: item.id,
              position: [item.x, item.elevation ?? 0, item.z],
              size: { width: item.w, height: item.h, depth: item.d },
              rotation: toViewRotation(item.rotation),
              color: furnitureColor(item),
              selectable: true,
              label: item.name,
              selectedLabel: item.name,
              dimensionsLabel: t.dimensions(toCm(item.w), toCm(item.d), toCm(item.h)),
            },
            item,
            catalog,
          ),
        ),
      ),
    [objects.furniture, t, catalog],
  );
  const selected = objects.furniture.find((item) => item.id === selectedId) ?? null;
  const selectedBox = selected ? boxById.get(selected.id) : undefined;
  const shift = (dx: number, dz: number) => {
    if (!selected || !selectedBox) return;
    const step = 0.1;
    const round = (value: number) => Math.round(value * 1000) / 1000;
    editBox(selectedBox.code, {
      x: round(selected.x + dx * step),
      z: round(selected.z + dz * step),
    });
  };

  return {
    t,
    rooms,
    ...scene,
    selectedId: selected?.id ?? null,
    select: setSelectedId,
    boxControls:
      selectedBox && selected
        ? {
            disabled: editingBox,
            left: () => shift(-1, 0),
            right: () => shift(1, 0),
            up: () => shift(0, -1),
            down: () => shift(0, 1),
            rotate: () => editBox(selectedBox.code, { rotation: selected.rotation - 90 }),
          }
        : null,
    selected: selected && {
      name: selected.name,
      dimensions: t.dimensions(toCm(selected.w), toCm(selected.d), toCm(selected.h)),
      warnings: warningTexts(t.warnings, objects, warnings.get(selected.id)),
      editTo: selectedBox
        ? packingPaths.detail(selectedBox.code)
        : planningPaths.editFurniture(selected.id),
      editLabel: selectedBox ? t.unloading.boxDetails : t.plan2d.edit,
    },
  };
}
