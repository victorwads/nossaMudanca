import { useMemo, useState } from 'react';
import { splitVolumes, styledVolume, useCatalog } from '@/shared/catalog';
import type { FloorPoint, Viewer3DRoom } from '@design/viewer3d';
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
  const { plan, warnings } = usePlanSession();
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
        plan.furniture.map((item) =>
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
    [plan.furniture, t, catalog],
  );
  const selected = plan.furniture.find((item) => item.id === selectedId) ?? null;

  return {
    t,
    rooms,
    ...scene,
    selectedId: selected?.id ?? null,
    select: setSelectedId,
    selected: selected && {
      name: selected.name,
      dimensions: t.dimensions(toCm(selected.w), toCm(selected.d), toCm(selected.h)),
      warnings: warningTexts(t.warnings, plan, warnings.get(selected.id)),
      editTo: planningPaths.editFurniture(selected.id),
    },
  };
}
