import type PlanningTranslation from './base';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const pt: PlanningTranslation = {
  title: 'Caminhão',
  sourcesSummary: (boxes, measured, furniture) =>
    `${plural(boxes, 'caixa', 'caixas')} (${measured} com medidas) · ${plural(furniture, 'móvel', 'móveis')}`,
  loading: 'Carregando caixas e móveis…',
  loadError: 'Não foi possível carregar os dados da carga.',
  saveError: 'Não foi possível salvar o plano do caminhão.',
  computeError: 'Não foi possível calcular a carga.',
  calculate: 'Calcular carga',
  calculating: 'Calculando…',
  empty: {
    title: 'Nada para carregar ainda',
    description:
      'A carga é montada com as caixas da mudança e os móveis do apartamento marcados para ir no caminhão.',
    toBoxes: 'Ir para as caixas',
    toApartment: 'Ir para o apartamento',
    noMeasuredBoxes: (boxes, size) =>
      boxes === 1
        ? `A caixa não tem medidas: usa a medida padrão (${size}).`
        : `Nenhuma das ${boxes} caixas tem medidas: todas usam a medida padrão (${size}).`,
    noBoxes: 'Nenhuma caixa cadastrada: a carga tem só os móveis.',
    noApartmentPlan: 'Sem plano do apartamento: os móveis ainda não entram na carga.',
    noFurnitureInTruck: 'Nenhum móvel do apartamento está marcado para ir no caminhão.',
  },
  truck: {
    title: 'Tamanho do caminhão',
    presets: { small: 'Pequeno', medium: 'Médio (3/4)', large: 'Grande', custom: 'Manual' },
    length: 'Comprimento (m)',
    width: 'Largura (m)',
    height: 'Altura (m)',
    invalid: 'Informe medidas positivas em metros.',
    summary: (size, volume) => `Baú ${size} · ${volume} m³`,
  },
  car: {
    title: 'Carro',
    hint: 'Itens separados da carga do caminhão. A área não representa a capacidade de um veículo.',
    stats: (count, volume) => `${count} ${count === 1 ? 'item' : 'itens'} · ${volume} m³`,
  },
  defaultBox: {
    title: 'Caixas sem medidas',
    description: 'Medida usada para as caixas que ainda não têm medidas.',
    width: 'Largura (cm)',
    height: 'Altura (cm)',
    depth: 'Profundidade (cm)',
    invalid: 'Informe medidas positivas em centímetros.',
  },
  result: {
    title: 'Carga',
    notCalculated: 'Toque em “Calcular carga” para ver onde cada item vai no caminhão.',
    stale: 'As caixas, os móveis ou o caminhão mudaram desde o último cálculo. Calcule de novo.',
    computedAt: (date) => `Calculada em ${date}`,
    occupancy: (percent) => `Ocupação ${percent}`,
    volume: (placed, total) => `${placed} de ${total} m³`,
    weight: (kg) => `≈ ${kg} kg`,
    placed: (placed, total) => `${placed} de ${total} itens carregados`,
    usedLength: (meters) => `${meters} m usados a partir da cabine`,
    sceneLabel: 'Visualização 3D da carga no caminhão',
    sceneLoading: 'Carregando 3D…',
    sceneUnavailable: 'Visualização 3D indisponível neste navegador.',
    sceneHint: 'Arraste para girar a visão. Toque num item (ou na lista) para ver os detalhes.',
  },
  selected: {
    title: 'Item selecionado',
    clear: 'Limpar seleção',
    order: (order) => `${order}º a entrar`,
    size: (size) => `Medidas ${size}`,
    position: (fromCab, fromLeft, fromFloor) =>
      `A ${fromCab} m da cabine, ${fromLeft} m da lateral esquerda, ${fromFloor} m do piso`,
    weight: (kg) => `Peso ≈ ${kg} kg`,
  },
  order: {
    title: 'Ordem de carregamento',
    description: 'Ordem em que os itens entram no caminhão (o primeiro fica junto à cabine).',
    row: (kind, size, kg) => `${kind} · ${size} · ≈ ${kg} kg`,
    selectedBadge: 'Selecionado',
  },
  unplaced: {
    title: 'Não couberam',
    warning: (count) =>
      `${plural(count, 'item não coube', 'itens não couberam')} no caminhão. Use um caminhão maior ou faça outra viagem.`,
    badge: 'Fora',
  },
  kinds: { box: 'Caixa', furniture: 'Móvel', appliance: 'Eletrodoméstico' },
};

export default pt;
