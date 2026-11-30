import type { ViewerCopy as T } from './i18n/base';
import type { NavigationMode, Viewer3DProps, Viewer3DVisibility } from './types';
import { IconControl } from './ViewerIcon';
interface Props {
  t: T;
  controls: Viewer3DProps['controls'];
  mode: NavigationMode;
  onMode: (mode: NavigationMode) => void;
  height: number;
  onHeight: (n: number) => void;
  visibility: Viewer3DVisibility;
  onVisibility: (v: Viewer3DVisibility) => void;
}
export function NavigationBar({
  t,
  controls,
  mode,
  onMode,
  height,
  onHeight,
  visibility,
  onVisibility,
}: Props) {
  if (controls === false) return null;
  const labels = (['names', 'dimensions', 'areaNames'] as const).filter(
    (v) => controls?.[v] !== false,
  );
  return (
    <div className="ds-scene3d__toolbar ds-scene3d__bottom" role="group" aria-label={t.navigation}>
      <div className="ds-scene3d__control-group ds-scene3d__nav">
        {(['orbit', 'fly', 'walk'] as const).map((v) => (
          <IconControl
            key={v}
            icon={v}
            label={t.navigationModes[v]}
            caption={t.navigationModes[v]}
            pressed={mode === v}
            onClick={() => onMode(v)}
          />
        ))}
      </div>
      {mode === 'walk' && (
        <label className="ds-scene3d__walk" title={t.height}>
          <input
            aria-label={t.height}
            inputMode="decimal"
            type="number"
            min="0.5"
            max="2.5"
            step="0.01"
            defaultValue={height}
            onChange={(e) => {
              if (e.currentTarget.validity.valid && e.currentTarget.value)
                onHeight(e.currentTarget.valueAsNumber);
            }}
            onBlur={(e) => {
              e.currentTarget.value = String(height);
            }}
          />
          <span aria-hidden="true">{t.metre}</span>
        </label>
      )}
      <p className="ds-scene3d__hint">
        <span>{t.hints[mode]}</span>
        <span>{mode === 'orbit' ? t.touchOrbit : t.touchMove}</span>
      </p>
      {labels.length > 0 && (
        <div
          className="ds-scene3d__control-group ds-scene3d__labels"
          role="group"
          aria-label={t.labels}
        >
          {labels.map((v) => (
            <IconControl
              key={v}
              icon={v}
              label={t.visibility[v]}
              pressed={visibility[v]}
              onClick={() => onVisibility({ ...visibility, [v]: !visibility[v] })}
            />
          ))}
        </div>
      )}
    </div>
  );
}
