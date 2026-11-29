/** Ponto na planta (x, z) em metros; z cresce para baixo na tela. */
export type PlanPoint = readonly [x: number, z: number];

export interface Plan2DRoom {
  id: string;
  points: readonly PlanPoint[];
  name?: string;
  /** Área em m²; omitida = calculada do polígono. */
  area?: number;
  color?: string;
}

export interface Plan2DItem {
  id: string;
  /** Centro do retângulo. */
  x: number;
  z: number;
  width: number;
  depth: number;
  /** Graus, sentido horário. */
  rotation?: number;
  color?: string;
  label?: string;
  /** Escreve o rótulo sobre o item (padrão true; o rótulo continua como nome acessível). */
  showLabel?: boolean;
  /** Permite arrastar e girar (padrão true). */
  movable?: boolean;
}

export interface Plan2DProps {
  /** Descrição acessível da planta (já traduzida). */
  label: string;
  /** Rótulo acessível do controle de girar 90° (já traduzido). */
  rotateLabel: string;
  rooms?: readonly Plan2DRoom[];
  items?: readonly Plan2DItem[];
  selectedId?: string | null;
  /** Item clicado (id) ou clique no vazio (null). Cômodos não são selecionáveis. */
  onSelect?: (id: string | null) => void;
  /** Emitido ao soltar um item arrastado (ou ao mover pelas setas do teclado). */
  onMove?: (id: string, x: number, z: number) => void;
  onRotate?: (id: string, rotation: number) => void;
  /** Passo de encaixe em metros (padrão 0.05; 0 desliga). */
  snap?: number;
  /** Formata a área exibida (padrão: 1 casa decimal + m²). */
  formatArea?: (squareMeters: number) => string;
  /** Altura CSS (padrão 420px). */
  height?: number | string;
}
