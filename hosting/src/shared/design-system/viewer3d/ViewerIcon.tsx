/* eslint-disable i18n-jsx/no-untranslated-string -- SVG path coordinates, not user-facing text. */
const ICONS = {
  orbit: 'M3 14c-1-3 3-7 9-9s10-1 10 2-4 7-10 9-10 1-9-2ZM9 13a4 4 0 1 0 6-5',
  fly: 'M2 13 22 3l-7 18-4-7-9-1Zm9 1 11-11',
  walk: 'M13 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0ZM5 13l4-1 3-5 3 1 2 5 4 1M12 9l-2 7-4 5m5-7 4 3 2 5',
  png: 'M3 7h4l2-3h6l2 3h4v13H3zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  views: 'm3 7 9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10',
  resolution: 'M3 4h18v13H3zM8 21h8m-4-4v4',
  day: 'M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19m0-14-1.5 1.5m-11 11L5 19m12-7a5 5 0 1 1-10 0 5 5 0 0 1 10 0Z',
  lightsOn:
    'M9 18h6m-5 3h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3ZM12 0v.01M4 4l.01.01M20 4l-.01.01',
  lightsOff:
    'M9 18h6m-5 3h4M8.4 13.8A6 6 0 0 1 7.2 6.4M10 3.3A6 6 0 0 1 17.4 12.5M14.6 16H9.4v-.2c0-.8-.4-1.5-1-2M3 3l18 18',
  night: 'M20.9 13.3A9 9 0 0 1 10.7 3.1 9 9 0 1 0 20.9 13.3Z',
  quality:
    'M3 6h4m4 0h10M3 12h11m4 0h3M3 18h5m4 0h9M11 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM18 12a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM12 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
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

export function ViewerIcon({ name }: { name: keyof typeof ICONS }) {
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

export function IconControl({
  icon,
  label,
  pressed,
  caption,
  onClick,
}: {
  icon: keyof typeof ICONS;
  label: string;
  pressed?: boolean;
  caption?: string;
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
      {caption && <span>{caption}</span>}
    </button>
  );
}
