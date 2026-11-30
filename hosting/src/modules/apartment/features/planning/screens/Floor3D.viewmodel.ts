import { useMemo, useState } from 'react';
import type { Viewer3DBox, Viewer3DRoom } from '@design/viewer3d';
import { useTranslation } from '@/shared/i18n';
import { furnitureColor, roomColor, roomPoints, toCm, toViewRotation } from '../models/plan';
import { usePlanSession } from '../context/planSession';
import { planningPaths } from '../paths';
import { warningTexts } from './warningText';

const WALL_HEIGHT = 0.12;

/** Aba 3D: cômodos e móveis como volumes; tocar num móvel mostra os detalhes. */
export function useFloor3DViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.apartment.planning);
  const { plan, warnings } = usePlanSession();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rooms = useMemo<Viewer3DRoom[]>(
    () =>
      plan.rooms.map((room) => ({
        id: room.id,
        label: room.name,
        points: roomPoints(room),
        color: roomColor(room),
        wallHeight: WALL_HEIGHT,
      })),
    [plan.rooms],
  );
  const boxes = useMemo<Viewer3DBox[]>(
    () =>
      plan.furniture.map((item) => ({
        id: item.id,
        position: [item.x, item.elevation ?? 0, item.z],
        size: { width: item.w, height: item.h, depth: item.d },
        rotation: toViewRotation(item.rotation),
        color: furnitureColor(item),
        selectable: true,
        label: item.name,
        selectedLabel: item.name,
        dimensionsLabel: t.dimensions(toCm(item.w), toCm(item.d), toCm(item.h)),
      })),
    [plan.furniture, t],
  );
  const selected = plan.furniture.find((item) => item.id === selectedId) ?? null;

  return {
    t,
    rooms,
    boxes,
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
