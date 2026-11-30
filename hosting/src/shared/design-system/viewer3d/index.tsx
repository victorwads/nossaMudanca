import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from '@/shared/i18n';
import { Button } from '@design/buttons';
import type { Viewer3DProps, Viewer3DQuality, Viewer3DVisibility } from './types';
import './styles.css';

export type * from './types';

const SceneCanvas = lazy(() => import('./SceneCanvas'));
const QUALITIES: readonly Viewer3DQuality[] = ['fast', 'realistic', 'raytracing'];
const TOGGLES: readonly (keyof Viewer3DVisibility)[] = ['names', 'dimensions', 'areaNames'];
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
  loadingLabel,
  unavailableLabel,
  ...props
}: Viewer3DProps) {
  const { scoped: t } = useTranslation((translation) => translation.viewer3d);
  const viewer = useRef<HTMLDivElement>(null);
  const [quality, setQuality] = useState<Viewer3DQuality>('fast');
  const [visibility, setVisibility] = useState(DEFAULT_VISIBILITY);
  const [full, setFull] = useState<'none' | 'native' | 'overlay'>('none');
  const currentQuality = controlledQuality ?? quality;
  const currentVisibility = { ...visibility, ...controlledVisibility };
  const visible = (key: keyof Viewer3DVisibility | 'fullscreen' | 'quality') =>
    controls !== false && controls?.[key] !== false;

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
      {(visible('quality') || visible('fullscreen') || TOGGLES.some(visible)) && (
        <div className="ds-scene3d__toolbar">
          {visible('quality') && (
            <label className="ds-scene3d__control">
              {t.quality}
              <select
                value={currentQuality}
                onChange={(event) => {
                  const next = QUALITIES.find((mode) => mode === event.target.value);
                  if (!next) return;
                  setQuality(next);
                  onQualityChange?.(next);
                }}
              >
                {QUALITIES.map((mode) => (
                  <option key={mode} value={mode}>
                    {t.modes[mode]}
                  </option>
                ))}
              </select>
            </label>
          )}
          {TOGGLES.filter(visible).map((key) => (
            <label key={key} className="ds-scene3d__control">
              <input
                type="checkbox"
                checked={currentVisibility[key]}
                onChange={(event) => {
                  const next = { ...currentVisibility, [key]: event.target.checked };
                  setVisibility(next);
                  onVisibilityChange?.(next);
                }}
              />
              {t.visibility[key]}
            </label>
          ))}
          {visible('fullscreen') && (
            <Button variant="secondary" size="small" onClick={() => void toggleFullscreen()}>
              {full === 'none' ? t.fullscreen : t.exitFullscreen}
            </Button>
          )}
        </div>
      )}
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
