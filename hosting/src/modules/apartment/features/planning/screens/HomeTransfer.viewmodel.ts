import { useRef, useState } from 'react';
import {
  applyHomeImport,
  BOX_MODEL_ID,
  createHomeBundle,
  createHomeFile,
  type ApartmentPlan,
  type HomeImportBatch,
  type RegisteredModel,
} from '@nossa-mudanca/planner-core';
import { useMoves } from '@/modules/moves';
import { getCatalogService } from '@/shared/catalog';
import { useTranslation } from '@/shared/i18n';
import { usePlanRepository } from '../context/planRepositoryContext';
import { touch } from '../models/plan';
import { exportHomeModels, importHomeModels } from '../services/homeModelTransfer';
import { downloadHomeJson, homeFileName, readHomeFiles } from '../services/planFile';
import { PlanFormatError } from '../services/planRepository';

interface DestinationPlan {
  plan: ApartmentPlan | null;
  invalid?: { data: unknown };
}
interface Preview {
  batch: HomeImportBatch;
  current: DestinationPlan;
  models: RegisteredModel[];
}

export function useHomeTransferViewModel(
  onImported: (plan: ApartmentPlan | null, warnings: string[]) => void,
) {
  const { scoped: t } = useTranslation(
    (translation) => translation.apartment.planning.homeTransfer,
  );
  const { current, local, userId } = useMoves();
  const moveId = local ? undefined : current?.id;
  const service = moveId ? getCatalogService() : null;
  const repository = usePlanRepository();
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [phase, setPhase] = useState<'reading' | 'saving' | 'exporting' | null>(null);
  const [selection, setSelection] = useState('keep');
  const [notice, setNotice] = useState<'done' | 'exportError' | null>(null);
  const busy = useRef(false);

  async function readCurrent(): Promise<DestinationPlan> {
    try {
      return { plan: await repository.get() };
    } catch (error) {
      if (error instanceof PlanFormatError) return { plan: null, invalid: { data: error.data } };
      throw error;
    }
  }

  async function choose(files: File[]) {
    if (busy.current) return;
    busy.current = true;
    setPhase('reading');
    setPreview(null);
    setErrors([]);
    setSelection('keep');
    try {
      const { batch, problems } = await readHomeFiles(files);
      const problemsText = problems.flatMap(({ name, code, details = [] }) => [
        `${name}: ${t[code]}`,
        ...details.slice(0, 6).map((detail) => `${name} · ${detail}`),
      ]);
      for (const {
        kind,
        files: [first, second],
        id,
      } of batch.conflicts)
        problemsText.push(
          kind === 'plan'
            ? t.conflictingPlan(first, second)
            : t.conflictingModel(id ?? '', first, second),
        );
      if (!problemsText.length && !batch.plan && !batch.models.length) problemsText.push(t.noFiles);
      if (batch.models.length && !service) problemsText.push(t.signIn);
      if (problemsText.length) {
        setErrors(problemsText);
        return;
      }
      const [destination, catalog] = await Promise.all([
        batch.plan ? readCurrent() : Promise.resolve({ plan: null }),
        service && moveId ? service.list(moveId, true) : Promise.resolve({ models: [] }),
      ]);
      setPreview({ batch, current: destination, models: catalog.models });
    } catch {
      setErrors([t.catalogError]);
    } finally {
      busy.current = false;
      setPhase(null);
    }
  }

  async function saveBackup(destination: DestinationPlan) {
    if (!destination.plan && !destination.invalid) return;
    const models = moveId && service ? await exportHomeModels(service, moveId) : [];
    if (destination.plan)
      downloadHomeJson(
        homeFileName(destination.plan, true),
        createHomeBundle(destination.plan, models),
      );
    else if (destination.invalid)
      downloadHomeJson('home-backup-raw.json', { ...destination.invalid, models });
  }

  async function confirm() {
    if (!preview || busy.current) return;
    busy.current = true;
    setPhase('saving');
    const { batch, current: destination, models } = preview;
    const existing = new Set(models.map(({ id }) => id));
    try {
      if (batch.plan) {
        try {
          const latest = await readCurrent();
          if (JSON.stringify(latest) !== JSON.stringify(destination))
            throw new Error('Plan changed after preview');
          await saveBackup(latest);
        } catch {
          setErrors([t.backupError]);
          setPreview(null);
          return;
        }
      }
      let saved: ApartmentPlan | null = null;
      const incoming = batch.models.filter(
        ({ id }) => selection === 'replace' || !existing.has(id),
      );
      await applyHomeImport(
        { models: incoming, plan: batch.plan },
        {
          saveModels: async (modelsToSave) => {
            if (!moveId || !service) throw new Error('No move catalog');
            await importHomeModels(service, moveId, modelsToSave, existing);
          },
          savePlan: async (plan) => {
            const stamped = touch(plan, new Date().toISOString(), userId);
            await repository.save(stamped);
            saved = stamped;
          },
        },
      );
      onImported(saved, batch.warnings);
      setNotice('done');
      setPreview(null);
      setOpen(false);
    } catch {
      setPreview(null);
      setErrors([t.importError]);
    } finally {
      busy.current = false;
      setPhase(null);
    }
  }

  async function exportPackage(plan: ApartmentPlan) {
    if (busy.current) return;
    busy.current = true;
    setPhase('exporting');
    setNotice(null);
    try {
      const models = service && moveId ? await exportHomeModels(service, moveId) : [];
      downloadHomeJson(homeFileName(plan, false), createHomeFile(plan, models));
    } catch {
      setNotice('exportError');
    } finally {
      busy.current = false;
      setPhase(null);
    }
  }

  const inputIds = new Set(preview?.batch.models.map(({ id }) => id));
  const conflicts = preview?.models.filter(({ id }) => inputIds.has(id)) ?? [];
  const available = new Set([
    BOX_MODEL_ID,
    ...inputIds,
    ...(preview?.models.map(({ id }) => id) ?? []),
  ]);
  const missing = [
    ...new Set(
      preview?.batch.plan?.furniture.flatMap(({ modelId }) =>
        modelId && !available.has(modelId) ? [modelId] : [],
      ),
    ),
  ];
  const planName = preview?.batch.plan?.name;
  const replaces = preview?.batch.plan && (preview.current.plan ?? preview.current.invalid);
  const replacement = !replaces
    ? null
    : preview.current.plan
      ? t.replaceNotice(preview.current.plan.name)
      : t.invalidNotice;
  return {
    open,
    t,
    errors,
    phase,
    planName,
    conflicts,
    selection,
    replacement,
    confirmLabel: replacement
      ? t.confirmReplace
      : conflicts.length && selection === 'replace'
        ? t.confirmModels
        : t.confirm,
    setSelection,
    preview: preview && {
      items: [
        { label: t.rooms, value: String(preview.batch.plan?.rooms.length ?? 0) },
        { label: t.objects, value: String(preview.batch.plan?.furniture.length ?? 0) },
        { label: t.models, value: String(preview.batch.models.length) },
      ],
      ignored: preview.batch.ignored ? t.ignored(preview.batch.ignored) : null,
      missing: missing.length ? t.missing(missing.join(', ')) : null,
    },
    openDialog: () => {
      setNotice(null);
      setOpen(true);
    },
    closeDialog: () => {
      if (busy.current) return;
      setOpen(false);
      setErrors([]);
      setPreview(null);
    },
    notice:
      notice === null
        ? null
        : notice === 'done'
          ? { tone: 'info' as const, text: t.imported }
          : { tone: 'error' as const, text: t.exportError },
    reset: () => {
      setPreview(null);
      setErrors([]);
    },
    choose: (files: File[]) => void choose(files),
    confirm: () => void confirm(),
    exportPackage: (plan: ApartmentPlan) => void exportPackage(plan),
    dropError: () => {
      setErrors([t.dropError]);
      setPreview(null);
    },
  };
}
