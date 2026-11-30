import { useCallback, useEffect, useMemo, useState } from 'react';
import { type ApartmentPlan } from '@nossa-mudanca/planner-core';
import { useMoves } from '@/modules/moves';
import { useTranslation } from '@/shared/i18n';
import { touch, warningsById } from '../models/plan';
import { usePlanRepository } from '../context/planRepositoryContext';
import type { PlanSession } from '../context/planSession';
import { useHomeBoxesViewModel } from './useHomeBoxes.viewmodel';
import { downloadPlan, readPlanFile } from '../services/planFile';
import { PlanFormatError } from '../services/planRepository';
import { useMoveModelImport } from '../services/useMoveModelImport';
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
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const modelImport = useMoveModelImport();
  const [importOpen, setImportOpen] = useState(false);
  const [working, setWorking] = useState(false);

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

  async function start(plan: ApartmentPlan, warnings: string[]) {
    const stamped = touch(plan, now(), userId);
    setWorking(true);
    setImportErrors([]);
    try {
      await repository.save(stamped);
      setImportWarnings(warnings);
      setSaveError(null);
      setImportOpen(false);
      setState({ status: 'ready', plan: stamped });
    } catch {
      setSaveError(t.saveError);
    } finally {
      setWorking(false);
    }
  }

  async function importFile(file: File) {
    setImportErrors([]);
    setSaveError(null);
    setWorking(true);
    const result = await readPlanFile(file);
    setWorking(false);
    if (!result.ok) {
      setImportErrors(result.errors);
      return;
    }
    if (state.status === 'ready' && !window.confirm(t.setup.confirmImportReplacement)) return;
    await start(result.plan, result.warnings);
  }

  async function replacePlan() {
    if (!window.confirm(t.confirmReplace)) return;
    try {
      await repository.remove();
      setImportWarnings([]);
      setSaveError(null);
      setState({ status: 'empty' });
    } catch {
      setSaveError(t.saveError);
    }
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
    importErrors,
    storedErrors: state.status === 'invalid' ? state.errors : [],
    importWarnings,
    working,
    warningsSummary: warnings.size ? t.warningsSummary(warnings.size) : null,
    retry,
    importFile: (file: File) => void importFile(file),
    modelImport,
    importOpen,
    setImportOpen,
    exportJson: () => {
      if (plan) downloadPlan(plan);
    },
    replacePlan: () => void replacePlan(),
    tabs: TABS.map((tab) => ({ id: tab, to: planningPaths.tab(tab), label: t.tabs[tab] })),
  };
}
