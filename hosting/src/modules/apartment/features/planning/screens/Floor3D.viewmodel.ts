import { useState } from 'react';
import type { Scene3DBox, Scene3DRoom } from '@design/scene3d';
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

  const rooms: Scene3DRoom[] = plan.rooms.map((room) => ({
    id: room.id,
    points: roomPoints(room),
    color: roomColor(room),
    wallHeight: WALL_HEIGHT,
    selectable: false,
  }));
  const boxes: Scene3DBox[] = plan.furniture.map((item) => ({
    id: item.id,
    position: [item.x, item.elevation ?? 0, item.z],
    size: { width: item.w, height: item.h, depth: item.d },
    rotation: toViewRotation(item.rotation),
    color: furnitureColor(item),
    selectable: true,
    ...(item.id === selectedId ? { label: item.name } : {}),
  }));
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
