import { IconControl, ViewerIcon } from './ViewerIcon';
import type { ViewerCopy as T } from './i18n/base';
import type {
  CameraPreset,
  Viewer3DProps,
  Viewer3DQuality,
  Viewer3DLighting,
  Viewer3DEnvironment,
  Viewer3DWallMode,
} from './types';
type WallOption = Viewer3DWallMode | 'roof';
interface Props {
  t: T;
  controls: Viewer3DProps['controls'];
  quality: Viewer3DQuality;
  onQuality: (q: Viewer3DQuality) => void;
  lighting: Viewer3DLighting;
  onLighting: (lighting: Viewer3DLighting) => void;
  /** null hides the switch (no room has a ceiling light). */
  interiorLights: boolean | null;
  onInteriorLights: (on: boolean) => void;
  environment: Viewer3DEnvironment;
  onEnvironment: (v: Viewer3DEnvironment) => void;
  architecture: boolean;
  wallMode: WallOption;
  onWallMode: (v: WallOption) => void;
  fullscreen: boolean;
  onFullscreen: () => void;
  scale: number;
  onScale: (n: number) => void;
  onView: (v: CameraPreset) => void;
  onPng: () => void;
}
export function ViewerControls({
  t,
  controls,
  quality,
  onQuality,
  lighting,
  onLighting,
  interiorLights,
  onInteriorLights,
  environment,
  onEnvironment,
  architecture,
  wallMode,
  onWallMode,
  fullscreen,
  onFullscreen,
  scale,
  onScale,
  onView,
  onPng,
}: Props) {
  if (controls === false) return null;
  return (
    <div className="ds-scene3d__toolbar ds-scene3d__top" role="group" aria-label={t.controls}>
      <div className="ds-scene3d__control-row ds-scene3d__scene-actions">
        {controls?.environment !== false && (
          <div
            className="ds-scene3d__control-group ds-scene3d__environment"
            role="group"
            aria-label={t.environment}
          >
            {(['nature', 'urban'] as const).map((v) => (
              <IconControl
                key={v}
                icon={v}
                label={t.environments[v]}
                pressed={environment === v}
                onClick={() => onEnvironment(v)}
              />
            ))}
          </div>
        )}
        {architecture && controls?.wallMode !== false && (
          <label className="ds-scene3d__select ds-scene3d__walls" title={t.wallMode}>
            <ViewerIcon name="wallMode" />
            <select
              aria-label={t.wallMode}
              value={wallMode}
              onChange={(e) => onWallMode(e.target.value as WallOption)}
            >
              {(['none', 'half', 'full'] as const).map((v) => (
                <option value={v} key={v}>
                  {t.wallModes[v]}
                </option>
              ))}
              {controls?.ceiling !== false && <option value="roof">{t.wallRoof}</option>}
            </select>
          </label>
        )}
      </div>
      <div className="ds-scene3d__control-row ds-scene3d__render-actions">
        {controls?.quality !== false && (
          <label className="ds-scene3d__select ds-scene3d__quality" title={t.quality}>
            <ViewerIcon name="quality" />
            <select
              aria-label={t.quality}
              value={quality}
              onChange={(e) => onQuality(e.target.value as Viewer3DQuality)}
            >
              {(['fast', 'realistic', 'raytracing', 'raytracingFull'] as const).map((v) => (
                <option value={v} key={v}>
                  {t.modes[v]}
                </option>
              ))}
            </select>
          </label>
        )}
        {controls?.resolution !== false && (
          <label className="ds-scene3d__select ds-scene3d__resolution" title={t.resolution}>
            <ViewerIcon name="resolution" />
            <select
              aria-label={t.resolution}
              value={scale}
              onChange={(e) => onScale(Number(e.target.value))}
            >
              {[1, 0.75, 0.5, 0.25].map((n) => (
                <option value={n} key={n}>{`${n * 100}%`}</option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="ds-scene3d__control-row ds-scene3d__view-actions">
        {architecture && controls?.lighting !== false && (
          <div className="ds-scene3d__lighting" role="group" aria-label={t.lighting}>
            <div className="ds-scene3d__control-group">
              {(['day', 'night'] as const).map((value) => (
                <IconControl
                  key={value}
                  icon={value}
                  label={t.lightingModes[value]}
                  caption={t.lightingModes[value]}
                  pressed={lighting === value}
                  onClick={() => {
                    if (lighting !== value) onLighting(value);
                  }}
                />
              ))}
            </div>
            {interiorLights !== null && controls?.interiorLights !== false && (
              <div className="ds-scene3d__control-group">
                <IconControl
                  icon={interiorLights ? 'lightsOn' : 'lightsOff'}
                  label={t.interiorLightsLabel}
                  caption={t.interiorLights}
                  pressed={interiorLights}
                  onClick={() => onInteriorLights(!interiorLights)}
                />
              </div>
            )}
          </div>
        )}
        {controls?.fullscreen !== false && (
          <div className="ds-scene3d__expand">
            <IconControl
              icon={fullscreen ? 'exitFullscreen' : 'fullscreen'}
              label={fullscreen ? t.exitFullscreen : t.more}
              caption={fullscreen ? t.exitFullscreen : t.fullscreen}
              onClick={onFullscreen}
            />
          </div>
        )}
      </div>
      {fullscreen && (
        <div className="ds-scene3d__extras">
          <label className="ds-scene3d__select" title={t.views}>
            <ViewerIcon name="views" />
            <select
              aria-label={t.views}
              value=""
              onChange={(e) => onView(e.target.value as CameraPreset)}
            >
              <option value="" disabled>
                {t.views}
              </option>
              {(['iso', 'top', 'front', 'side'] as const).map((v) => (
                <option value={v} key={v}>
                  {t.presets[v]}
                </option>
              ))}
            </select>
          </label>
          <IconControl icon="png" label={t.png} onClick={onPng} />
        </div>
      )}
    </div>
  );
}
