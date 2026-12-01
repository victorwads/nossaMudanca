import type { Translation } from '@wads.dev/i18n-ts';

export type ViewerCopy = {
  [K in keyof Viewer3DTranslation as string extends K ? never : K]: Viewer3DTranslation[K];
};

export default interface Viewer3DTranslation extends Translation {
  wallRoof: string;
  navigation: string;
  navigationModes: Record<'orbit' | 'fly' | 'walk', string>;
  hints: Record<'orbit' | 'fly' | 'walk', string>;
  touchOrbit: string;
  touchMove: string;
  metre: string;
  height: string;
  resolution: string;
  views: string;
  presets: Record<'iso' | 'top' | 'front' | 'side', string>;
  png: string;
  pngError: string;
  more: string;
  joystick: string;
  up: string;
  down: string;
  labels: string;
  controls: string;
  environment: string;
  environments: Record<'nature' | 'urban', string>;
  quality: string;
  lighting: string;
  lightingModes: Record<'day' | 'night', string>;
  interiorLights: string;
  interiorLightsOn: string;
  interiorLightsOff: string;
  modes: Record<'fast' | 'realistic' | 'raytracing' | 'raytracingFull', string>;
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
