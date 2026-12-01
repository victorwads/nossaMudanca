/** Coordenadas em metros: x à direita, y para cima, z para a frente (visto de cima, z cresce para baixo). */
export type Vec3 = readonly [x: number, y: number, z: number];
/** Ponto no plano do piso (x, z), em metros. */
export type FloorPoint = readonly [x: number, z: number];

/** Dimensões em metros: largura (x), altura (y) e profundidade (z). */
export interface Size3 {
  width: number;
  height: number;
  depth: number;
}

export interface Scene3DBox {
  id: string;
  /** Centro da BASE da caixa. */
  position: Vec3;
  size: Size3;
  /** Graus em torno do eixo vertical, sentido horário visto de cima (igual ao Plan2D). */
  rotation?: number;
  /** Cor CSS (ex.: #c8a27a). */
  color?: string;
  /** Texto exibido acima da caixa. */
  label?: string;
  /** Medidas já formatadas pelo ViewModel. */
  dimensionsLabel?: string;
  /** Difere de label apenas para manter o nome visível quando selecionado. */
  selectedLabel?: string;
  material?: Viewer3DMaterial;
  selectable?: boolean;
  /** 0..1; abaixo de 1 a caixa fica translúcida. */
  opacity?: number;
}

export interface Scene3DOpening {
  type: 'door' | 'window';
  offset: number;
  width: number;
  height: number;
  sill: number;
}

export interface Scene3DWall {
  from: FloorPoint;
  to: FloorPoint;
  thickness?: number | undefined;
  height?: number | undefined;
  kind?: 'full' | 'half' | 'railing' | undefined;
  railing?: { height: number; postSpacing?: number | undefined } | undefined;
  openings?: readonly Scene3DOpening[] | undefined;
}

export interface Scene3DFixture {
  outline: readonly FloorPoint[];
  height: number;
  elevation?: number | undefined;
  color?: string | undefined;
  kind: 'shaft' | 'bbq' | 'counter' | 'column' | 'other';
}

export interface Scene3DRoom {
  id: string;
  /** Contorno do piso no plano (x, z), em ordem. */
  points: readonly FloorPoint[];
  label?: string;
  dimensionsLabel?: string;
  color?: string;
  /** Altura das paredes baixas; omitido ou 0 = sem paredes. */
  wallHeight?: number;
  wallColor?: string;
  /** Arquitetura interativa, em metros. Sem segmentos explícitos, usa o contorno do piso. */
  architecture?: {
    height: number;
    /** Explicit null denotes an uncovered room; omitted uses wall height. */
    ceilingHeight?: number | null | undefined;
    walls?: readonly Scene3DWall[] | undefined;
    fixtures?: readonly Scene3DFixture[] | undefined;
    wallFootprints?: readonly (readonly FloorPoint[])[] | undefined;
  };
  /** Altura do piso (y). Padrão 0. */
  elevation?: number;
  selectable?: boolean;
}

/** Volume em wireframe (ex.: caçamba), com piso translúcido. */
export interface Scene3DContainer {
  id: string;
  /** Centro da BASE do volume. */
  position: Vec3;
  size: Size3;
  rotation?: number;
  color?: string;
  label?: string;
  dimensionsLabel?: string;
  selectable?: boolean;
}

export interface Scene3DContent {
  boxes: readonly Scene3DBox[];
  models?: readonly Viewer3DModel[];
  rooms: readonly Scene3DRoom[];
  containers: readonly Scene3DContainer[];
}

export interface Scene3DProps {
  /** Descrição acessível da cena (já traduzida). */
  label: string;
  boxes?: readonly Scene3DBox[];
  models?: readonly Viewer3DModel[];
  rooms?: readonly Scene3DRoom[];
  containers?: readonly Scene3DContainer[];
  selectedId?: string | null;
  /** Clique em algo selecionável (id) ou no vazio (null). */
  onSelect?: (id: string | null) => void;
  /** Altura CSS da área (padrão 420px). */
  height?: number | string;
  /** Mostra grade no chão (padrão true). */
  grid?: boolean;
  background?: string;
  /** Ao mudar, reenquadra a câmera no conteúdo (o primeiro conteúdo é sempre enquadrado). */
  fitKey?: string | number;
  /** Texto enquanto o motor 3D carrega (já traduzido). */
  loadingLabel?: string;
  /** Texto quando WebGL não está disponível (já traduzido). */
  unavailableLabel?: string;
}

export interface Viewer3DMaterial {
  color?: string;
  roughness?: number;
  metalness?: number;
  transmission?: number;
  ior?: number;
  sheen?: number;
  clearcoat?: number;
  clearcoatRoughness?: number;
  thickness?: number;
  opacity?: number;
  sheenRoughness?: number;
  specularIntensity?: number;
  normalStrength?: number;
  /** URLs resolvidas pelo consumidor (não caminhos de Storage). */
  maps?: Partial<Record<'map' | 'normalMap' | 'roughnessMap', string>>;
}

export type Viewer3DModelSource =
  { type: 'glb'; url: string } | { type: 'procedural'; parts: readonly Viewer3DPart[] };

/** Medidas, centro e raios relativos à caixa envolvente unitária do modelo, base y=0. */
export interface Viewer3DPart {
  center: Vec3;
  size: Size3;
  slot: string;
  radius?: number | undefined;
  shape?: 'box' | 'sphere' | 'cone' | 'torus';
}

export interface Viewer3DModel extends Scene3DBox {
  source: Viewer3DModelSource;
  /** Chave = nome do material no GLB ou slot da parte procedural. */
  materialSlots?: Readonly<Record<string, Viewer3DMaterial>>;
}

export type Viewer3DEnvironment = 'nature' | 'urban';
export type Viewer3DWallMode = 'full' | 'half' | 'none';

export type NavigationMode = 'orbit' | 'fly' | 'walk';
export type CameraPreset = 'iso' | 'top' | 'front' | 'side';

/** raytracing troca para o raster enquanto a câmera se move; raytracingFull nunca troca. */
export type Viewer3DQuality = 'fast' | 'realistic' | 'raytracing' | 'raytracingFull';

export const isRaytracing = (quality: Viewer3DQuality) =>
  quality === 'raytracing' || quality === 'raytracingFull';
export type Viewer3DLighting = 'day' | 'night';

export interface Viewer3DVisibility {
  names: boolean;
  dimensions: boolean;
  areaNames: boolean;
}

export interface Viewer3DProps extends Scene3DProps {
  /** Estado controlado quando informado. */
  quality?: Viewer3DQuality;
  onQualityChange?: (quality: Viewer3DQuality) => void;
  lighting?: Viewer3DLighting;
  onLightingChange?: (lighting: Viewer3DLighting) => void;
  /** Luzes internas dos cômodos, independentes de Dia/Noite. Padrão: preferência local (ligadas). */
  interiorLights?: boolean;
  onInteriorLightsChange?: (on: boolean) => void;
  visibility?: Partial<Viewer3DVisibility>;
  onVisibilityChange?: (visibility: Viewer3DVisibility) => void;
  onHover?: (id: string | null) => void;
  /** Domo controlado; por padrão Natureza quando os controles de domo estão disponíveis. */
  environment?: Viewer3DEnvironment;
  onEnvironmentChange?: (environment: Viewer3DEnvironment) => void;
  /** Estado controlado quando informado. */
  wallMode?: Viewer3DWallMode;
  onWallModeChange?: (mode: Viewer3DWallMode) => void;
  ceiling?: boolean;
  onCeilingChange?: (visible: boolean) => void;
  /** Escopo para lembrar as escolhas (qualidade, dia/noite, domo, paredes, navegação…) após F5, na sessionStorage da aba. Sem ele, nada é salvo. */
  storageKey?: string;
  /** false esconde a barra inteira; o objeto permite esconder controles individuais. */
  controls?:
    | false
    | Partial<
        Record<
          | keyof Viewer3DVisibility
          | 'fullscreen'
          | 'quality'
          | 'lighting'
          | 'interiorLights'
          | 'resolution'
          | 'environment'
          | 'wallMode'
          | 'ceiling',
          boolean
        >
      >;
}

export type Viewer3DBox = Scene3DBox;
export type Viewer3DRoom = Scene3DRoom;
export type Viewer3DContainer = Scene3DContainer;
export type Viewer3DContent = Scene3DContent;
