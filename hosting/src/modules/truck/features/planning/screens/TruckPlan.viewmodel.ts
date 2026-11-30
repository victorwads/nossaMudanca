import { useCallback, useEffect, useMemo, useState } from 'react';
import { weightOf, type Placement, type Truck } from '@nossa-mudanca/planner-core';
import { useTranslation } from '@/shared/i18n';
import { useTruckPlanRepository } from '../context/truckPlanRepositoryContext';
import {
  cm,
  DEFAULT_TRUCK_CONFIG,
  itemKind,
  loadSignature,
  loadStats,
  parseMeasures,
  placementToScene,
  PRESET_IDS,
  summarizeSources,
  toSavedLoad,
  TRUCK_PRESETS,
  truckItemsFor,
  truckToScene,
  type MeasureInput,
  type SavedLoad,
  type TruckConfig,
  type TruckPresetId,
  type TruckSources,
} from '../models/truckPlan';
import { computeLoad } from '../services/loadCalculator';
import { sourcePaths } from '../paths';

type LoadState =
  { status: 'loading' } | { status: 'error' } | { status: 'ready'; sources: TruckSources };

const truckInput = (t: Truck): MeasureInput => ({
  a: String(t.length),
  b: String(t.width),
  c: String(t.height),
});
const boxInput = (b: TruckConfig['defaultBoxCm']): MeasureInput => ({
  a: String(b.width),
  b: String(b.height),
  c: String(b.depth),
});

const fmt = (n: number, digits = 2) =>
  n.toLocaleString(undefined, { maximumFractionDigits: digits, minimumFractionDigits: 0 });
const sizeCm = (l: number, w: number, h: number) => `${cm(l)} × ${cm(w)} × ${cm(h)} cm`;
const sizeM = (truck: Truck) =>
  `${fmt(truck.length)} × ${fmt(truck.width)} × ${fmt(truck.height)} m`;

export function useTruckPlanViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.truck.planning);
  const repository = useTruckPlanRepository();
  const [state, setState] = useState<LoadState>({ status: 'loading' });
  const [config, setConfig] = useState<TruckConfig>(DEFAULT_TRUCK_CONFIG);
  const [load, setLoad] = useState<SavedLoad | null>(null);
  const [truckFields, setTruckFields] = useState(truckInput(DEFAULT_TRUCK_CONFIG.truck));
  const [boxFields, setBoxFields] = useState(boxInput(DEFAULT_TRUCK_CONFIG.defaultBoxCm));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [computing, setComputing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(
    () =>
      Promise.all([repository.loadSources(), repository.loadPlan()])
        .then(([sources, plan]) => {
          if (plan) {
            setConfig(plan.config);
            setLoad(plan.load);
            setTruckFields(truckInput(plan.config.truck));
            setBoxFields(boxInput(plan.config.defaultBoxCm));
          }
          setState({ status: 'ready', sources });
        })
        .catch(() => {
          setState({ status: 'error' });
        }),
    [repository],
  );

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  function retry() {
    setState({ status: 'loading' });
    void fetchAll();
  }

  const sources = state.status === 'ready' ? state.sources : null;
  const items = useMemo(() => (sources ? truckItemsFor(sources, config) : []), [sources, config]);
  const summary = sources ? summarizeSources(sources, items) : null;

  function persist(nextConfig: TruckConfig, nextLoad: SavedLoad | null) {
    setError(null);
    repository.savePlan({ config: nextConfig, load: nextLoad }).catch(() => {
      setError(t.saveError);
    });
  }

  function applyConfig(next: TruckConfig) {
    setConfig(next);
    persist(next, load);
  }

  function choosePreset(preset: TruckPresetId) {
    const truck = preset === 'custom' ? config.truck : TRUCK_PRESETS[preset];
    setTruckFields(truckInput(truck));
    applyConfig({ ...config, preset, truck });
  }

  const parsedTruck = parseMeasures(truckFields);
  const parsedBox = parseMeasures(boxFields);

  function commitTruck() {
    if (!parsedTruck) return;
    const [length, width, height] = parsedTruck;
    const truck = { length, width, height };
    if (loadSignature([], truck) === loadSignature([], config.truck)) return;
    applyConfig({ ...config, preset: 'custom', truck });
  }

  function commitBox() {
    if (!parsedBox) return;
    const [width, height, depth] = parsedBox;
    const current = config.defaultBoxCm;
    if (current.width === width && current.height === height && current.depth === depth) return;
    applyConfig({ ...config, defaultBoxCm: { width, height, depth } });
  }

  async function calculate() {
    setComputing(true);
    setError(null);
    try {
      const result = await computeLoad(items, config.truck);
      const saved = toSavedLoad(result, items, config.truck, new Date().toISOString());
      setLoad(saved);
      setSelectedId(null);
      persist(config, saved);
    } catch {
      setError(t.computeError);
    } finally {
      setComputing(false);
    }
  }

  const kindLabel = (p: Placement['item']) => t.kinds[itemKind(p)];

  const stats = load ? loadStats(load) : null;
  const stale = !!load && load.signature !== loadSignature(items, config.truck);
  const selected = load?.placements.find((p) => p.item.id === selectedId) ?? null;
  const d = config.defaultBoxCm;

  const scene = useMemo(
    () =>
      load
        ? {
            containers: [
              {
                ...truckToScene(load.truck),
                label: t.truck.title,
                dimensionsLabel: sizeM(load.truck),
              },
            ],
            boxes: load.placements.map((p) => ({
              ...placementToScene(p),
              selectable: true,
              label: `${p.order}. ${p.item.name}`,
              selectedLabel: `${p.order}. ${p.item.name}`,
              dimensionsLabel: sizeCm(p.dx, p.dy, p.dz),
              ...(selectedId && p.item.id !== selectedId ? { opacity: 0.25 } : {}),
            })),
            fitKey: load.computedAt,
          }
        : null,
    [load, selectedId, t.truck.title],
  );

  return {
    t,
    status: state.status,
    retry,
    error,
    subtitle: summary
      ? t.sourcesSummary(summary.boxes, summary.measuredBoxes, summary.furniture)
      : null,
    links: sourcePaths,
    isEmpty: items.length === 0,
    notices: summary
      ? {
          noBoxes: summary.boxes === 0,
          noMeasuredBoxes:
            summary.boxes > 0 && summary.measuredBoxes === 0
              ? t.empty.noMeasuredBoxes(summary.boxes, `${d.width} × ${d.height} × ${d.depth} cm`)
              : null,
          noApartmentPlan: !summary.hasApartmentPlan,
          noFurnitureInTruck: summary.hasApartmentPlan && summary.furniture === 0,
        }
      : null,
    canCalculate: items.length > 0 && !computing,
    computing,
    calculate: () => void calculate(),
    presets: PRESET_IDS.map((id) => ({
      id,
      label: t.truck.presets[id],
      active: config.preset === id,
      choose: () => {
        choosePreset(id);
      },
    })),
    truckFields: {
      length: { value: truckFields.a, set: (a: string) => setTruckFields((f) => ({ ...f, a })) },
      width: { value: truckFields.b, set: (b: string) => setTruckFields((f) => ({ ...f, b })) },
      height: { value: truckFields.c, set: (c: string) => setTruckFields((f) => ({ ...f, c })) },
      commit: commitTruck,
      error: parsedTruck ? null : t.truck.invalid,
      summary: t.truck.summary(
        sizeM(config.truck),
        fmt(config.truck.length * config.truck.width * config.truck.height, 1),
      ),
    },
    boxFields: {
      width: { value: boxFields.a, set: (a: string) => setBoxFields((f) => ({ ...f, a })) },
      height: { value: boxFields.b, set: (b: string) => setBoxFields((f) => ({ ...f, b })) },
      depth: { value: boxFields.c, set: (c: string) => setBoxFields((f) => ({ ...f, c })) },
      commit: commitBox,
      error: parsedBox ? null : t.defaultBox.invalid,
    },
    result:
      load && stats && scene
        ? {
            stale,
            computedAt: t.result.computedAt(new Date(load.computedAt).toLocaleString()),
            stats: [
              t.result.occupancy(`${fmt(stats.occupancy * 100, 0)}%`),
              t.result.volume(fmt(stats.placedVolume, 1), fmt(stats.truckVolume, 1)),
              t.result.weight(fmt(stats.weightKg, 0)),
              t.result.placed(stats.placedCount, stats.placedCount + stats.unplacedCount),
              t.result.usedLength(fmt(stats.usedLength)),
            ],
            scene,
            selectedId,
            select: setSelectedId,
            selected: selected
              ? {
                  title: `${selected.order}. ${selected.item.name}`,
                  lines: [
                    `${kindLabel(selected.item)} · ${t.selected.order(selected.order)}`,
                    t.selected.size(sizeCm(selected.dx, selected.dy, selected.dz)),
                    t.selected.position(fmt(selected.x), fmt(selected.y), fmt(selected.z)),
                    t.selected.weight(fmt(weightOf(selected.item), 0)),
                    ...(selected.item.note ? [selected.item.note] : []),
                  ],
                }
              : null,
            clearSelection: () => {
              setSelectedId(null);
            },
            order: load.placements.map((p) => ({
              id: p.item.id,
              order: String(p.order),
              name: p.item.name,
              subtitle: t.order.row(
                kindLabel(p.item),
                sizeCm(p.dx, p.dy, p.dz),
                fmt(weightOf(p.item), 0),
              ),
              selected: p.item.id === selectedId,
              select: () => {
                setSelectedId(p.item.id);
              },
            })),
            unplaced: load.unplaced.map((item) => ({
              id: item.id,
              name: item.name,
              subtitle: t.order.row(
                kindLabel(item),
                sizeCm(item.l, item.w, item.h),
                fmt(weightOf(item), 0),
              ),
            })),
          }
        : null,
  };
}
