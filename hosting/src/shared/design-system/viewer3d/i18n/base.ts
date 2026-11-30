import type { Translation } from '@wads.dev/i18n-ts';

export default interface Viewer3DTranslation extends Translation {
  controls: string;
  environment: string;
  environments: Record<'nature' | 'urban', string>;
  quality: string;
  modes: Record<'fast' | 'realistic' | 'raytracing', string>;
  visibility: Record<'names' | 'dimensions' | 'areaNames', string>;
  wallMode: string;
  wallModes: Record<'full' | 'half' | 'none', string>;
  ceiling: string;
  fullscreen: string;
  exitFullscreen: string;
  loading: string;
  unavailable: string;
  preparingRaytracing: string;
  raytracingUnavailable: string;
}
