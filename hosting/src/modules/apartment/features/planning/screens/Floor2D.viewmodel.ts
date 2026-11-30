import { useState } from 'react';
import type { Plan2DItem, Plan2DRoom } from '@design/plan2d';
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
  const { plan, warnings, commit } = usePlanSession();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const rooms: Plan2DRoom[] = plan.rooms.map((room) => ({
    id: room.id,
    name: room.name,
    points: roomPoints(room),
    color: roomColor(room),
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
  const items: Plan2DItem[] = [...plan.furniture]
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
    }));

  const selected = plan.furniture.find((item) => item.id === selectedId) ?? null;

  return {
    t,
    rooms,
    items,
    selectedId: selected?.id ?? null,
    select: setSelectedId,
    move: (id: string, x: number, z: number) => {
      commit(moveFurniture(plan, id, x, z));
    },
    rotate: (id: string, rotation: number) => {
      commit(rotateFurniture(plan, id, rotation));
    },
    selected: selected && {
      name: selected.name,
      room: plan.rooms.find((room) => room.id === selected.roomId)?.name ?? t.furniture.noRoom,
      dimensions: t.dimensions(toCm(selected.w), toCm(selected.d), toCm(selected.h)),
      transport: selected.transport,
      warnings: warningTexts(t.warnings, plan, warnings.get(selected.id)),
      editTo: planningPaths.editFurniture(selected.id),
    },
  };
}
