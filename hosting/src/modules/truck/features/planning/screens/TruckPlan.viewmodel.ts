import { useCallback, useEffect, useMemo, useState } from 'react';
import { weightOf, type Placement, type Truck } from '@nossa-mudanca/planner-core';
import { boxedVolume, splitVolumes, styledVolume, useCatalog } from '@/shared/catalog';
import type { Viewer3DBox, Viewer3DContainer } from '@design/viewer3d';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from '@/modules/moves';
import { useTruckPlanRepository } from '../context/truckPlanRepositoryContext';
import {
  carCargoLayout,
  carItemsFor,
  cm,
  DEFAULT_TRUCK_CONFIG,
  itemKind,
  loadSignature,
  loadStats,
  parseMeasures,
  placementToScene,
  summarizeSources,
  toSavedLoad,
  truckItemsFor,
  truckToScene,
  type MeasureInput,
  type SavedLoad,
  type TruckConfig,
  type TruckSources,
} from '../models/truckPlan';
import { computeLoad } from '../services/loadCalculator';
import { useNavigate } from 'react-router';
import { planningPaths, sourcePaths, truckTabs } from '../paths';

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
  const navigate = useNavigate();
  const [dismissed, setDismissed] = useState<string[]>([]);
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
  const carItems = useMemo(() => (sources ? carItemsFor(sources, config) : []), [sources, config]);
  const { current: move, local } = useMoves();
  const { state: catalog } = useCatalog(
    local
      ? undefined
      : move?.id && sources?.furniture?.some(({ modelId }) => modelId)
        ? move.id
        : undefined,
  );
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
  const loadedPlacements = useMemo(() => {
    const allowed = new Set(items.map(({ id }) => id));
    return (load?.placements ?? []).filter((p) => allowed.has(p.item.id));
  }, [items, load]);
  const selected = loadedPlacements.find((p) => p.item.id === selectedId) ?? null;
  const d = config.defaultBoxCm;

  const car = useMemo(() => carCargoLayout(carItems), [carItems]);
  const scene = useMemo(() => {
    const lookup = new Map((sources?.furniture ?? []).map((f) => [f.id, f]));
    const truck = load?.truck ?? config.truck;
    const containers: Viewer3DContainer[] = [];
    if (load || items.length)
      containers.push({
        ...truckToScene(truck),
        label: t.truck.title,
        dimensionsLabel: sizeM(truck),
      });
    const offset = containers.length ? truck.width + 0.75 : 0;
    if (carItems.length)
      containers.push({
        id: 'car-area',
        position: [car.width / 2, 0, offset + car.depth / 2],
        size: { width: car.width, height: car.height, depth: car.depth },
        label: t.car.title,
        color: '#4374a4',
      });
    const carVolumes = car.positions.map(({ item, x, z }) => {
      const f = item.source?.type === 'furniture' ? lookup.get(item.source.id) : undefined;
      const box: Viewer3DBox = {
        id: item.id,
        position: [x, 0, z + offset],
        size: { width: f?.w ?? item.l, height: item.h, depth: f?.d ?? item.w },
        label: item.name,
        dimensionsLabel: sizeCm(f?.w ?? item.l, f?.d ?? item.w, item.h),
        color: f?.color ?? '#7fa4c6',
      };
      return f ? styledVolume(box, f, catalog) : boxedVolume(box);
    });
    const truckVolumes = loadedPlacements.map((p) => {
      const f = p.item.source?.type === 'furniture' ? lookup.get(p.item.source.id) : undefined;
      const label = `${p.order}. ${p.item.name}`;
      const box: Viewer3DBox = {
        ...placementToScene(p),
        selectable: true,
        label,
        selectedLabel: label,
        dimensionsLabel: sizeCm(p.dx, p.dy, p.dz),
        ...(f?.color ? { color: f.color } : {}),
      };
      return f ? styledVolume(box, f, catalog) : boxedVolume(box);
    });
    return {
      containers,
      ...splitVolumes([...truckVolumes, ...carVolumes]),
      fitKey: `${load?.computedAt ?? ''}/${car.width}/${car.depth}/${sizeM(truck)}`,
    };
  }, [
    sources,
    config.truck,
    load,
    car,
    carItems.length,
    items.length,
    t,
    catalog,
    loadedPlacements,
  ]);

  const excluded = (sources?.furniture ?? []).filter(
    (f) => f.transport === 'none' && f.kind !== 'box',
  );
  const missing = summary ? summary.boxes - summary.measuredBoxes : 0;
  const notices = [
    error,
    items.length && summary?.boxes === 0 && t.empty.noBoxes,
    missing > 0 && t.empty.noMeasuredBoxes(missing, `${d.width} × ${d.height} × ${d.depth} cm`),
    summary?.boxes && !summary.hasApartmentPlan && t.empty.noApartmentPlan,
    summary?.boxes && summary.hasApartmentPlan && !summary.furniture && t.empty.noFurnitureInTruck,
    stale && t.result.stale,
    !!items.length && !!load?.unplaced.length && t.unplaced.warning(load.unplaced.length),
  ].filter((line): line is string => typeof line === 'string');

  return {
    t,
    status: state.status,
    retry,
    error,
    links: sourcePaths,
    isEmpty: items.length === 0 && carItems.length === 0,
    scene,
    selectedId,
    select: setSelectedId,
    car: carItems.length ? { items: carItems } : null,
    notices: notices.filter((line) => !dismissed.includes(line)),
    dismissNotices: () => setDismissed(notices),
    hasTruckItems: items.length > 0,
    excluded,
    tabs: truckTabs.map((id) => ({ id, label: t.tabs[id], to: planningPaths.tab(id) })),
    canCalculate: items.length > 0 && !computing && !!parsedTruck && !!parsedBox,
    computing,
    calculate: () => void calculate(),
    truckFields: {
      length: { value: truckFields.a, set: (a: string) => setTruckFields((f) => ({ ...f, a })) },
      width: { value: truckFields.b, set: (b: string) => setTruckFields((f) => ({ ...f, b })) },
      height: { value: truckFields.c, set: (c: string) => setTruckFields((f) => ({ ...f, c })) },
      commit: commitTruck,
      error: parsedTruck ? null : t.truck.invalid,
    },
    boxFields: {
      width: { value: boxFields.a, set: (a: string) => setBoxFields((f) => ({ ...f, a })) },
      height: { value: boxFields.b, set: (b: string) => setBoxFields((f) => ({ ...f, b })) },
      depth: { value: boxFields.c, set: (c: string) => setBoxFields((f) => ({ ...f, c })) },
      commit: commitBox,
      error: parsedBox ? null : t.defaultBox.invalid,
    },
    result:
      load && stats && items.length
        ? {
            stats: [
              { label: t.result.occupancy, value: `${fmt(stats.occupancy * 100, 0)}%` },
              { label: t.result.volume, value: `${fmt(stats.placedVolume, 1)} m³` },
              { label: t.result.weight, value: t.result.weightValue(fmt(stats.weightKg, 0)) },
              {
                label: t.result.placed,
                value: `${stats.placedCount}/${stats.placedCount + stats.unplacedCount}`,
              },
            ],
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
            order: loadedPlacements.map((p) => ({
              id: p.item.id,
              order: String(p.order),
              name: p.item.name,
              subtitle: t.order.row(
                kindLabel(p.item),
                sizeCm(p.dx, p.dy, p.dz),
                fmt(weightOf(p.item), 0),
              ),
              select: () => {
                setSelectedId(p.item.id);
                void navigate(planningPaths.tab('3d'));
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
