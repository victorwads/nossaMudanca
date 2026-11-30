import type Viewer3DTranslation from './base';

const en: Viewer3DTranslation = {
  controls: '3D controls',
  environment: 'Environment',
  environments: { nature: 'Nature', urban: 'Urban' },
  quality: 'Quality',
  modes: { fast: 'Fast', realistic: 'Realistic', raytracing: 'Ray tracing' },
  visibility: { names: 'Names', dimensions: 'Dimensions', areaNames: 'Area names' },
  wallMode: 'Walls',
  wallModes: { full: 'Full walls', half: 'Half walls', none: 'No walls' },
  ceiling: 'Ceiling',
  fullscreen: 'Fullscreen',
  exitFullscreen: 'Exit fullscreen',
  loading: 'Loading 3D viewer…',
  unavailable: '3D viewer unavailable on this device.',
  preparingRaytracing: 'Preparing ray tracing…',
  raytracingUnavailable: 'Ray tracing unavailable on this device; using Realistic mode.',
};

export default en;
