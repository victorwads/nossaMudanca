import type {
  Viewer3DEnvironment,
  Viewer3DProps,
  Viewer3DQuality,
  Viewer3DVisibility,
  Viewer3DWallMode,
} from './types';

const QUALITIES = ['fast', 'realistic', 'raytracing'] as const;
const TOGGLES = ['names', 'dimensions', 'areaNames'] as const;
const ENVIRONMENTS = ['nature', 'urban'] as const;
const WALL_MODES = ['full', 'half', 'none'] as const;

/* eslint-disable i18n-jsx/no-untranslated-string -- SVG path coordinates, not user-facing text. */
const ICONS = {
  quality:
    'M12 2v5m0 10v5M2 12h5m10 0h5M5 5l3 3m8 8 3 3m0-14-3 3m-8 8-3 3M12 8l1.2 2.8L16 12l-2.8 1.2L12 16l-1.2-2.8L8 12l2.8-1.2Z',
  names: 'M3 4h8l10 10-7 7L4 11zM8 8h.01',
  dimensions: 'M3 8h18v8H3zM7 8v3m5-3v4m5-4v3',
  areaNames: 'M3 3h18v18H3zM3 13h8V3m0 10h4m3 0h3',
  nature: 'M2 20 9 7l4 7 3-5 6 11H2Zm4.5-8.4 2.5 2 2.5-2M18 3h.01',
  urban: 'M2 21h20M4 21V8h6v13m0-17h10v17M13 8h4m-4 4h4m-4 4h4M7 12h.01M7 16h.01',
  wallMode: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v5m6 0v5m-6 0v4',
  ceiling: 'M3 19V9l9-5 9 5v10M3 10h18M8 19v-5m8 5v-5',
  fullscreen: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  exitFullscreen: 'M3 9h6V3m6 0v6h6m0 6h-6v6m-6 0v-6H3',
};

/* eslint-enable i18n-jsx/no-untranslated-string */

function ViewerIcon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={ICONS[name]} />
    </svg>
  );
}

function IconControl({
  icon,
  label,
  pressed,
  onClick,
}: {
  icon: keyof typeof ICONS;
  label: string;
  pressed?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className="ds-scene3d__icon-control"
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={pressed}
      onClick={onClick}
    >
      <ViewerIcon name={icon} />
    </button>
  );
}

interface ControlsProps {
  t: {
    controls: string;
    quality: string;
    modes: Readonly<Record<Viewer3DQuality, string>>;
    visibility: Readonly<Record<keyof Viewer3DVisibility, string>>;
    environment: string;
    environments: Readonly<Record<Viewer3DEnvironment, string>>;
    wallMode: string;
    wallModes: Readonly<Record<Viewer3DWallMode, string>>;
    ceiling: string;
    fullscreen: string;
    exitFullscreen: string;
  };
  controls: Viewer3DProps['controls'];
  quality: Viewer3DQuality;
  onQuality: (quality: Viewer3DQuality) => void;
  visibility: Viewer3DVisibility;
  onVisibility: (visibility: Viewer3DVisibility) => void;
  environment: Viewer3DEnvironment;
  onEnvironment: (environment: Viewer3DEnvironment) => void;
  architecture: boolean;
  wallMode: Viewer3DWallMode;
  onWallMode: (mode: Viewer3DWallMode) => void;
  ceiling: boolean;
  onCeiling: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
}

export function ViewerControls({
  t,
  controls,
  quality,
  onQuality,
  visibility,
  onVisibility,
  environment,
  onEnvironment,
  architecture,
  wallMode,
  onWallMode,
  ceiling,
  onCeiling,
  fullscreen,
  onFullscreen,
}: ControlsProps) {
  if (controls === false) return null;
  const toggles = TOGGLES.filter((key) => controls?.[key] !== false);
  const hasWallMode = architecture && controls?.wallMode !== false;
  const hasCeiling = architecture && controls?.ceiling !== false;
  if (
    !toggles.length &&
    !hasWallMode &&
    !hasCeiling &&
    controls?.quality === false &&
    controls.environment === false &&
    controls.fullscreen === false
  )
    return null;
  return (
    <div className="ds-scene3d__toolbar" role="group" aria-label={t.controls}>
      {controls?.quality !== false && (
        <label className="ds-scene3d__select" title={t.quality}>
          <ViewerIcon name="quality" />
          <select
            aria-label={t.quality}
            value={quality}
            onChange={(event) => {
              const next = QUALITIES.find((mode) => mode === event.target.value);
              if (next) onQuality(next);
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
      {toggles.length > 0 && (
        <div className="ds-scene3d__control-group">
          {toggles.map((key) => (
            <IconControl
              key={key}
              icon={key}
              label={t.visibility[key]}
              pressed={visibility[key]}
              onClick={() => onVisibility({ ...visibility, [key]: !visibility[key] })}
            />
          ))}
        </div>
      )}
      {controls?.environment !== false && (
        <div
          className="ds-scene3d__control-group ds-scene3d__environment"
          role="group"
          aria-label={t.environment}
        >
          {ENVIRONMENTS.map((mode) => (
            <IconControl
              key={mode}
              icon={mode}
              label={t.environments[mode]}
              pressed={environment === mode}
              onClick={() => onEnvironment(mode)}
            />
          ))}
        </div>
      )}
      {(hasWallMode || hasCeiling) && (
        <div className="ds-scene3d__architecture-controls">
          {hasWallMode && (
            <label className="ds-scene3d__select" title={t.wallMode}>
              <ViewerIcon name="wallMode" />
              <select
                aria-label={t.wallMode}
                value={wallMode}
                onChange={(event) => {
                  const next = WALL_MODES.find((mode) => mode === event.target.value);
                  if (next) onWallMode(next);
                }}
              >
                {WALL_MODES.map((mode) => (
                  <option key={mode} value={mode}>
                    {t.wallModes[mode]}
                  </option>
                ))}
              </select>
            </label>
          )}
          {hasCeiling && (
            <IconControl icon="ceiling" label={t.ceiling} pressed={ceiling} onClick={onCeiling} />
          )}
        </div>
      )}
      {controls?.fullscreen !== false && (
        <IconControl
          icon={fullscreen ? 'exitFullscreen' : 'fullscreen'}
          label={fullscreen ? t.exitFullscreen : t.fullscreen}
          onClick={onFullscreen}
        />
      )}
    </div>
  );
}
