import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { ViewerControls } from './ViewerControls';
import type {
  Viewer3DEnvironment,
  Viewer3DProps,
  Viewer3DQuality,
  Viewer3DVisibility,
  Viewer3DWallMode,
} from './types';
import './styles.css';

export type * from './types';

const SceneCanvas = lazy(() => import('./SceneCanvas'));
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
  ...props
}: Viewer3DProps) {
  const { scoped: t } = useTranslation((translation) => translation.viewer3d);
  const viewer = useRef<HTMLDivElement>(null);
  const [quality, setQuality] = useState<Viewer3DQuality>('fast');
  const [visibility, setVisibility] = useState(DEFAULT_VISIBILITY);
  const [environment, setEnvironment] = useState<Viewer3DEnvironment>('nature');
  const [wallMode, setWallMode] = useState<Viewer3DWallMode>('half');
  const [ceiling, setCeiling] = useState(false);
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
        visibility={currentVisibility}
        onVisibility={(next) => {
          setVisibility(next);
          onVisibilityChange?.(next);
        }}
        environment={currentEnvironment}
        onEnvironment={(next) => {
          setEnvironment(next);
          onEnvironmentChange?.(next);
        }}
        architecture={props.rooms?.some((room) => room.architecture !== undefined) ?? false}
        wallMode={currentWallMode}
        onWallMode={(next) => {
          setWallMode(next);
          onWallModeChange?.(next);
        }}
        ceiling={currentCeiling}
        onCeiling={() => {
          setCeiling(!currentCeiling);
          onCeilingChange?.(!currentCeiling);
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
            {...(sceneEnvironment ? { environment: sceneEnvironment } : {})}
            wallMode={currentWallMode}
            ceiling={currentCeiling}
            quality={currentQuality}
            visibility={currentVisibility}
            unavailableLabel={unavailableLabel ?? t.unavailable}
            preparingRaytracingLabel={t.preparingRaytracing}
            raytracingUnavailableLabel={t.raytracingUnavailable}
          />
        </Suspense>
      </div>
    </div>
  );
}
