import type Viewer3DTranslation from './base';

const pt: Viewer3DTranslation = {
  controls: 'Controles 3D',
  environment: 'Domo',
  environments: { nature: 'Natureza', urban: 'Urbano' },
  quality: 'Qualidade',
  modes: { fast: 'Rápido', realistic: 'Realista', raytracing: 'Ray tracing' },
  visibility: { names: 'Nomes', dimensions: 'Dimensões', areaNames: 'Nomes das áreas' },
  wallMode: 'Paredes',
  wallModes: { full: 'Paredes inteiras', half: 'Meia parede', none: 'Sem paredes' },
  ceiling: 'Teto',
  fullscreen: 'Tela cheia',
  exitFullscreen: 'Sair da tela cheia',
  loading: 'Carregando visualizador 3D…',
  unavailable: 'Visualizador 3D indisponível neste dispositivo.',
  preparingRaytracing: 'Preparando ray tracing…',
  raytracingUnavailable: 'Ray tracing indisponível neste dispositivo; usando o modo Realista.',
};

export default pt;
