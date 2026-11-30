import { useCallback, useEffect, useMemo, useState } from 'react';
import { type ApartmentPlan } from '@nossa-mudanca/planner-core';
import { useMoves } from '@/modules/moves';
import { useTranslation } from '@/shared/i18n';
import { touch, warningsById } from '../models/plan';
import { usePlanRepository } from '../context/planRepositoryContext';
import type { PlanSession } from '../context/planSession';
import { useHomeBoxesViewModel } from './useHomeBoxes.viewmodel';
import { useHomeTransferViewModel } from './HomeTransfer.viewmodel';
import { PlanFormatError } from '../services/planRepository';
import { planningPaths, type ApartmentTab } from '../paths';

type LoadState =
  | { status: 'loading' }
  | { status: 'empty' }
  | { status: 'ready'; plan: ApartmentPlan }
  /** Há um plano salvo, mas fora do formato: pode ser substituído por importação. */
  | { status: 'invalid'; errors: string[] }
  | { status: 'error' };

const TABS: readonly ApartmentTab[] = ['planta', '3d', 'moveis', 'catalogo'];
const now = () => new Date().toISOString();

/** Tela do apartamento: carrega o plano (ou oferece importar) e o compartilha com as abas. */
export function useApartmentPlanViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.apartment.planning);
  const repository = usePlanRepository();
  const { userId } = useMoves();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [saveError, setSaveError] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [catalogVersion, setCatalogVersion] = useState(0);
  const transfer = useHomeTransferViewModel((saved, notes) => {
    if (saved) {
      setState({ status: 'ready', plan: saved });
      setImportWarnings(notes);
      setSaveError(null);
    }
    setCatalogVersion((version) => version + 1);
  });

  const fetchPlan = useCallback(
    () =>
      repository
        .get()
        .then((plan) => {
          setState(plan ? { status: 'ready', plan } : { status: 'empty' });
        })
        .catch((error: unknown) => {
          setState(
            error instanceof PlanFormatError
              ? { status: 'invalid', errors: error.errors }
              : { status: 'error' },
          );
        }),
    [repository],
  );

  useEffect(() => {
    void fetchPlan();
  }, [fetchPlan]);

  function retry() {
    setState({ status: 'loading' });
    void fetchPlan();
  }

  const plan = state.status === 'ready' ? state.plan : null;
  const unloading = useHomeBoxesViewModel(plan);
  const volumes = unloading.projection?.volumes;
  const objects = useMemo(
    () => (plan ? { ...plan, furniture: [...plan.furniture, ...(volumes ?? [])] } : null),
    [plan, volumes],
  );
  const warnings = useMemo(() => (objects ? warningsById(objects) : new Map()), [objects]);

  const session: PlanSession | null = plan && {
    plan,
    objects: objects ?? plan,
    boxById: unloading.projection?.byId ?? new Map(),
    editBox: unloading.edit,
    editingBox: unloading.busy,
    warnings,
    commit: (next) => {
      const stamped = touch(next, now(), userId);
      setState({ status: 'ready', plan: stamped });
      setSaveError(null);
      repository.save(stamped).catch(() => {
        setSaveError(t.saveError);
      });
    },
  };

  return {
    t,
    status: state.status,
    session,
    unloading: {
      ...unloading,
      options: [
        { value: '', label: t.unloading.automatic(unloading.defaultRoom?.name) },
        ...unloading.rooms.map(({ id, name }) => ({ value: id, label: name })),
      ],
      setDefault: (value: string) => {
        if (!session) return;
        const { defaultBoxRoomId: _previous, ...rest } = session.plan;
        session.commit(value ? { ...rest, defaultBoxRoomId: value } : rest);
      },
    },
    subtitle: plan?.name ?? t.setup.subtitle,
    saveError,
    storedErrors: state.status === 'invalid' ? state.errors : [],
    importWarnings,
    warningsSummary: warnings.size ? t.warningsSummary(warnings.size) : null,
    retry,
    transfer,
    exportPackage: () => {
      if (plan) transfer.exportPackage(plan);
    },
    catalogVersion,
    tabs: TABS.map((tab) => ({ id: tab, to: planningPaths.tab(tab), label: t.tabs[tab] })),
  };
}
