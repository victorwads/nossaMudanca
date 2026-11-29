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
  selectable?: boolean;
  /** 0..1; abaixo de 1 a caixa fica translúcida. */
  opacity?: number;
}

export interface Scene3DRoom {
  id: string;
  /** Contorno do piso no plano (x, z), em ordem. */
  points: readonly FloorPoint[];
  color?: string;
  /** Altura das paredes baixas; omitido ou 0 = sem paredes. */
  wallHeight?: number;
  wallColor?: string;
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
}

export interface Scene3DContent {
  boxes: readonly Scene3DBox[];
  rooms: readonly Scene3DRoom[];
  containers: readonly Scene3DContainer[];
}

export interface Scene3DProps {
  /** Descrição acessível da cena (já traduzida). */
  label: string;
  boxes?: readonly Scene3DBox[];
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
