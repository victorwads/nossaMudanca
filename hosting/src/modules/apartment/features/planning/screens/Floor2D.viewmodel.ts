import { useState } from 'react';
import { useSearchParams } from 'react-router';
import type { Plan2DItem, Plan2DRoom } from '@design/plan2d';
import { packingPaths } from '@/modules/boxes';
import { useTranslation } from '@/shared/i18n';
import {
  furnitureColor,
  moveFurniture,
  roomColor,
  roomPoints,
  rotateFurniture,
  toCm,
  toViewRotation,
} from '../models/plan';
import { usePlanSession } from '../context/planSession';
import { planningPaths } from '../paths';
import { warningTexts } from './warningText';

const WARNING_COLOR = '#e8a090';
const LABEL_MIN_AREA = 1.2;
const planPoint = ({ x, y }: { x: number; y: number }) => [x, y] as const;

/** Aba Planta 2D: arrastar e girar móveis (salva ao soltar). */
export function useFloor2DViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.apartment.planning);
  const { plan, objects, boxById, editBox, editingBox, warnings, commit } = usePlanSession();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const roomId = params.get('room');
  const focusedRoom = plan.rooms.find((room) => room.id === roomId && room.enabled !== false);

  const rooms: Plan2DRoom[] = plan.rooms.map((room) => ({
    id: room.id,
    name: room.name,
    points: roomPoints(room),
    color: roomColor(room),
    highlighted: focusedRoom?.id === room.id,
    ...(room.walls && {
      walls: room.walls.map(({ a, b, id, kind, thickness }) => ({
        from: planPoint(a),
        to: planPoint(b),
        kind,
        thickness,
        openings:
          id === undefined ? undefined : room.openings?.filter(({ wallId }) => wallId === id),
      })),
    }),
    fixtures: room.fixtures?.map(({ outline }) => outline.map(planPoint)),
    wallFootprints: room.wallFootprints?.map((outline) => outline.map(planPoint)),
    ...(room.publishedArea ? { area: room.publishedArea } : {}),
  }));
  // Itens elevados (ar-condicionado, caixas sobre armários) por último, para ficarem por cima.
  const items: Plan2DItem[] = [...objects.furniture]
    .sort((a, b) => (a.elevation ?? 0) - (b.elevation ?? 0))
    .map((item) => ({
      id: item.id,
      x: item.x,
      z: item.z,
      width: item.w,
      depth: item.d,
      rotation: toViewRotation(item.rotation),
      color: warnings.has(item.id) ? WARNING_COLOR : furnitureColor(item),
      label: item.name,
      // Nomes só nos móveis grandes (o selecionado sempre mostra), para a planta continuar legível.
      showLabel: item.w * item.d >= LABEL_MIN_AREA,
      movable: !boxById.has(item.id) || !editingBox,
    }));

  const selected = objects.furniture.find((item) => item.id === selectedId) ?? null;
  const selectedBox = selected ? boxById.get(selected.id) : undefined;

  return {
    t,
    rooms,
    items,
    selectedId: selected?.id ?? null,
    focusedRoom: focusedRoom?.name ?? null,
    clearRoom: () => setParams({}, { replace: true }),
    select: setSelectedId,
    move: (id: string, x: number, z: number) => {
      const box = boxById.get(id);
      if (box) editBox(box.code, { x, z });
      else commit(moveFurniture(plan, id, x, z));
    },
    rotate: (id: string, rotation: number) => {
      const box = boxById.get(id);
      if (box) editBox(box.code, { rotation: toViewRotation(rotation) });
      else commit(rotateFurniture(plan, id, rotation));
    },
    selected: selected && {
      name: selected.name,
      room: plan.rooms.find((room) => room.id === selected.roomId)?.name ?? t.furniture.noRoom,
      dimensions: t.dimensions(toCm(selected.w), toCm(selected.d), toCm(selected.h)),
      transport: selected.transport,
      warnings: warningTexts(t.warnings, objects, warnings.get(selected.id)),
      editTo: selectedBox
        ? packingPaths.detail(selectedBox.code)
        : planningPaths.editFurniture(selected.id),
      editLabel: selectedBox ? t.unloading.boxDetails : t.plan2d.edit,
    },
  };
}
