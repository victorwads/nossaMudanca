import { useEffect, useMemo, useState } from 'react';
import {
  boxRooms,
  defaultBoxRoom,
  placeHomeBoxes,
  type ApartmentPlan,
  type HomeBox,
} from '@nossa-mudanca/planner-core';
import { useMoveBoxRepository } from '@/modules/boxes';
import { manualBoxPose, projectHomeBoxes, type BoxPoseEdit } from '../models/homeBoxes';

const EMPTY: readonly HomeBox[] = [];
const now = () => new Date().toISOString();

export function useHomeBoxesViewModel(plan: ApartmentPlan | null) {
  const repository = useMoveBoxRepository();
  const planRooms = plan?.rooms;
  const [boxes, setBoxes] = useState<readonly HomeBox[]>(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [source, setSource] = useState<typeof repository>();
  useEffect(() => {
    if (planRooms === undefined) return;
    const controller = new AbortController();
    const isActive = () => !controller.signal.aborted;
    // Abre/atualiza só na entrada, na troca da planta ou em uma tentativa explícita.
    // A transação respeita posições que outro membro já criou durante a leitura.
    void Promise.resolve().then(async () => {
      if (!isActive() || !plan) return;
      setBusy(true);
      setError(false);
      try {
        const time = now();
        const loaded = await repository.layoutHomeBoxes(
          (current) => placeHomeBoxes(plan, current, time).placements,
        );
        if (isActive()) {
          setBoxes(loaded);
          setSource(repository);
        }
      } catch {
        if (isActive()) setError(true);
      } finally {
        if (isActive()) setBusy(false);
      }
    });
    return () => {
      controller.abort();
    };
    // Edits to furniture or the default do not automatically reflow boxes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repository, planRooms, attempt]);

  const visible = source === repository ? boxes : EMPTY;
  const projection = useMemo(
    () => (plan ? projectHomeBoxes(plan, visible) : null),
    [plan, visible],
  );
  const rooms = boxRooms(planRooms ?? []);
  const defaultRoom = defaultBoxRoom(rooms);
  const defaultValue = rooms.some(({ id }) => id === plan?.defaultBoxRoomId)
    ? (plan?.defaultBoxRoomId ?? '')
    : '';

  async function update(operation: Parameters<typeof repository.layoutHomeBoxes>[0]) {
    if (busy) return;
    setBusy(true);
    setError(false);
    try {
      setBoxes(await repository.layoutHomeBoxes(operation));
      setSource(repository);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return {
    projection,
    busy,
    error,
    rooms,
    defaultRoom,
    defaultValue,
    retry: () => setAttempt((n) => n + 1),
    canReflow: visible.some(({ placement }) => !placement || placement.auto),
    unplaced: visible.filter(({ placement }) => !placement).length,
    reflow: () => {
      if (!plan) return;
      const time = now();
      void update((current) => placeHomeBoxes(plan, current, time, true).placements);
    },
    edit: (code: string, edit: BoxPoseEdit) => {
      if (!plan) return;
      const time = now();
      void update((current) => {
        const pose = current.find((box) => box.code === code)?.placement;
        return pose ? new Map([[code, manualBoxPose(plan.rooms, pose, edit, time)]]) : new Map();
      });
    },
  };
}
