import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { NavigationBar } from './NavigationBar';
import { inRange, isBoolean, isVisibility, oneOf, useSessionState } from './persist';
import type { CanvasActions } from './SceneCanvas';
import type { NavigationMode, CameraPreset } from './types';
import { ViewerControls } from './ViewerControls';
import type {
  Viewer3DEnvironment,
  Viewer3DLighting,
  Viewer3DProps,
  Viewer3DQuality,
  Viewer3DVisibility,
  Viewer3DWallMode,
} from './types';
import './styles.css';

export type * from './types';

const SceneCanvas = lazy(() => import('./SceneCanvas'));
const LIGHTS_KEY = 'ds-scene3d:interior-lights';
function storedLights() {
  try {
    return globalThis.localStorage.getItem(LIGHTS_KEY) !== 'off';
  } catch {
    return true;
  }
}
function storeLights(on: boolean) {
  try {
    globalThis.localStorage.setItem(LIGHTS_KEY, on ? 'on' : 'off');
  } catch {
    /* Private mode or storage disabled: keep it for this session only. */
  }
}

const SCALE_KEY = 'ds-scene3d:resolution';
const SCALES = [1, 0.75, 0.5, 0.25];
function storedScale() {
  try {
    const value = Number(globalThis.localStorage.getItem(SCALE_KEY));
    return SCALES.includes(value) ? value : 1;
  } catch {
    return 1;
  }
}
function storeScale(scale: number) {
  try {
    globalThis.localStorage.setItem(SCALE_KEY, String(scale));
  } catch {
    /* Storage disabled: keep it for this session only. */
  }
}

const DEFAULT_VISIBILITY: Viewer3DVisibility = {
  names: false,
  dimensions: false,
  areaNames: false,
};

export function Viewer3D({
  height = 420,
  controls,
  quality: controlledQuality,
  onQualityChange,
  lighting: controlledLighting,
  onLightingChange,
  interiorLights: controlledInteriorLights,
  onInteriorLightsChange,
  visibility: controlledVisibility,
  onVisibilityChange,
  environment: controlledEnvironment,
  onEnvironmentChange,
  wallMode: controlledWallMode,
  onWallModeChange,
  ceiling: controlledCeiling,
  onCeilingChange,
  loadingLabel,
  unavailableLabel,
  storageKey,
  ...props
}: Viewer3DProps) {
  const { scoped: t } = useTranslation((translation) => translation.viewer3d);
  const viewer = useRef<HTMLDivElement>(null);
  const actions = useRef<CanvasActions>(null);
  const [mode, setMode] = useSessionState<NavigationMode>(
    storageKey,
    'navigation',
    'orbit',
    oneOf('orbit', 'fly', 'walk'),
  );
  const areas = [...(props.rooms ?? []), ...(props.containers ?? [])];
  const [eyeHeight, setEyeHeight] = useSessionState(storageKey, 'eyeHeight', 1.75, inRange(0.5, 3));
  const [scale, setScale] = useState(storedScale);
  const [view, setView] = useState<{ preset: CameraPreset } | null>(null);
  const [pngFailed, setPngFailed] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const selectedId = props.selectedId === undefined ? picked : props.selectedId;
  const selected = [...(props.boxes ?? []), ...(props.models ?? []), ...areas].find(
    (item) => item.id === selectedId,
  );
  async function savePng() {
    const blob = await actions.current?.snapshot();
    setPngFailed(!blob);
    if (!blob) return;
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = 'scene-3d.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  const [quality, setQuality] = useSessionState<Viewer3DQuality>(
    storageKey,
    'quality',
    () =>
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(min-width: 768px) and (pointer: fine)').matches
        ? 'realistic'
        : 'fast',
    oneOf('fast', 'realistic', 'raytracing', 'raytracingFull'),
  );
  const [lighting, setLighting] = useSessionState<Viewer3DLighting>(
    storageKey,
    'lighting',
    'day',
    oneOf('day', 'night'),
  );
  const currentLighting = controlledLighting ?? lighting;
  const [interiorLights, setInteriorLights] = useState(storedLights);
  const currentInteriorLights = controlledInteriorLights ?? interiorLights;
  const architecture = props.rooms?.some((room) => room.architecture !== undefined) ?? false;
  const roomLights =
    props.rooms?.some(
      (room) => room.architecture !== undefined && room.architecture.ceilingHeight !== null,
    ) ?? false;
  const [visibility, setVisibility] = useSessionState<Viewer3DVisibility>(
    storageKey,
    'visibility',
    DEFAULT_VISIBILITY,
    isVisibility,
  );
  const [environment, setEnvironment] = useSessionState<Viewer3DEnvironment>(
    storageKey,
    'environment',
    'nature',
    oneOf('nature', 'urban'),
  );
  const [wallMode, setWallMode] = useSessionState<Viewer3DWallMode>(
    storageKey,
    'wallMode',
    'half',
    oneOf('full', 'half', 'none'),
  );
  const [ceiling, setCeiling] = useSessionState(storageKey, 'ceiling', false, isBoolean);
  const [full, setFull] = useState<'none' | 'native' | 'overlay'>('none');
  const currentQuality = controlledQuality ?? quality;
  const currentVisibility = { ...visibility, ...controlledVisibility };
  const currentEnvironment = controlledEnvironment ?? environment;
  const currentWallMode = controlledWallMode ?? wallMode;
  const currentCeiling = controlledCeiling ?? ceiling;
  const sceneEnvironment =
    controlledEnvironment ??
    (controls !== false && controls?.environment !== false ? currentEnvironment : undefined);

  useEffect(() => {
    const onChange = () =>
      setFull(document.fullscreenElement === viewer.current ? 'native' : 'none');
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  useEffect(() => {
    if (full !== 'overlay') return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFull('none');
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', onKey);
    };
  }, [full]);

  async function toggleFullscreen() {
    const element = viewer.current;
    if (!element) return;
    if (full === 'native') {
      await document.exitFullscreen();
      return;
    }
    if (full === 'overlay') {
      setFull('none');
      return;
    }
    try {
      await element.requestFullscreen();
      return;
    } catch {
      /* Unsupported (including older iOS) or blocked inside an iframe. */
    }
    setFull('overlay');
  }

  return (
    <div ref={viewer} className="ds-scene3d" data-fullscreen={full}>
      <ViewerControls
        t={t}
        controls={controls}
        quality={currentQuality}
        onQuality={(next) => {
          setQuality(next);
          onQualityChange?.(next);
        }}
        lighting={currentLighting}
        onLighting={(next) => {
          setLighting(next);
          onLightingChange?.(next);
        }}
        environment={currentEnvironment}
        interiorLights={roomLights ? currentInteriorLights : null}
        onInteriorLights={(next) => {
          setInteriorLights(next);
          storeLights(next);
          onInteriorLightsChange?.(next);
        }}
        onEnvironment={(next) => {
          setEnvironment(next);
          onEnvironmentChange?.(next);
        }}
        architecture={architecture}
        wallMode={currentCeiling && currentWallMode === 'full' ? 'roof' : currentWallMode}
        onWallMode={(next) => {
          const roof = next === 'roof';
          const walls = roof ? 'full' : next;
          setWallMode(walls);
          onWallModeChange?.(walls);
          setCeiling(roof);
          onCeilingChange?.(roof);
        }}
        scale={scale}
        onScale={(next) => {
          setScale(next);
          storeScale(next);
        }}
        onPng={() => void savePng()}
        onView={(preset) => {
          setMode('orbit');
          setView({ preset });
        }}
        fullscreen={full !== 'none'}
        onFullscreen={() => void toggleFullscreen()}
      />
      <div className="ds-scene3d__stage" style={{ height }}>
        <Suspense
          fallback={
            <span role="status" className="ds-scene3d__status">
              {loadingLabel ?? t.loading}
            </span>
          }
        >
          <SceneCanvas
            {...props}
            t={t}
            mode={mode}
            eyeHeight={eyeHeight}
            scale={scale}
            actions={actions}
            view={view}
            selectedId={selectedId}
            onSelect={(id) => {
              setPicked(id);
              props.onSelect?.(id);
            }}
            {...(sceneEnvironment ? { environment: sceneEnvironment } : {})}
            wallMode={currentWallMode}
            ceiling={currentCeiling}
            quality={currentQuality}
            lighting={currentLighting}
            interiorLights={currentInteriorLights}
            visibility={currentVisibility}
            unavailableLabel={unavailableLabel ?? t.unavailable}
            preparingRaytracingLabel={t.preparingRaytracing}
            raytracingUnavailableLabel={t.raytracingUnavailable}
          />
        </Suspense>
        {full !== 'none' && selected && (
          <div role="status" className="ds-scene3d__info">
            <strong>{selected.label ?? selected.id}</strong>
            {selected.dimensionsLabel && <span>{selected.dimensionsLabel}</span>}
          </div>
        )}
        {pngFailed && (
          <p role="alert" className="ds-scene3d__progress">
            {t.pngError}
          </p>
        )}
      </div>
      <NavigationBar
        t={t}
        controls={controls}
        mode={mode}
        onMode={setMode}
        height={eyeHeight}
        onHeight={setEyeHeight}
        visibility={currentVisibility}
        onVisibility={(next) => {
          setVisibility(next);
          onVisibilityChange?.(next);
        }}
      />
    </div>
  );
}
