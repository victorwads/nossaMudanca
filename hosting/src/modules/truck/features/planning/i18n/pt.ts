import type PlanningTranslation from './base';

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`;

const pt: PlanningTranslation = {
  title: 'Caminhão',
  tabs: { '3d': '3D', configuration: 'Configuração', cargo: 'Carga' },
  dismiss: 'Fechar avisos',
  truckUnit: 'metros',
  boxUnit: 'centímetros',
  excluded: 'Fora do transporte',
  summary: 'Resumo da carga',
  noTruck: 'Nenhum item destinado ao caminhão.',
  noFit: 'Nenhum item carregado.',
  loading: 'Carregando caixas e móveis…',
  loadError: 'Não foi possível carregar os dados da carga.',
  saveError: 'Não foi possível salvar o plano do caminhão.',
  computeError: 'Não foi possível calcular a carga.',
  calculate: 'Calcular carga',
  calculating: 'Calculando…',
  empty: {
    title: 'Nada para carregar ainda',
    description:
      'A carga é montada com as caixas da mudança e os móveis do novo lar marcados para ir no caminhão.',
    toBoxes: 'Ir para as caixas',
    toApartment: 'Ir para o novo lar',
    noMeasuredBoxes: (boxes, size) =>
      `${plural(boxes, 'caixa usa', 'caixas usam')} a medida padrão (${size}).`,
    noBoxes: 'Nenhuma caixa cadastrada: a carga tem só os móveis.',
    noApartmentPlan: 'Sem plano do novo lar: os móveis ainda não entram na carga.',
    noFurnitureInTruck: 'Nenhum móvel do novo lar está marcado para ir no caminhão.',
  },
  truck: {
    title: 'Tamanho do caminhão',
    length: 'Comprimento',
    width: 'Largura',
    height: 'Altura',
    invalid: 'Informe medidas positivas em metros.',
  },
  car: {
    title: 'Carro',
    hint: 'Itens separados da carga do caminhão. A área não representa a capacidade de um veículo.',
    stats: (count, volume) => `${count} ${count === 1 ? 'item' : 'itens'} · ${volume} m³`,
  },
  defaultBox: {
    title: 'Caixas sem medidas',
    width: 'Largura',
    height: 'Altura',
    depth: 'Profundidade',
    invalid: 'Informe medidas positivas em centímetros.',
  },
  result: {
    title: 'Carga',
    notCalculated: 'Toque em “Calcular carga” para ver onde cada item vai no caminhão.',
    stale: 'As caixas, os móveis ou o caminhão mudaram desde o último cálculo. Calcule de novo.',
    computedAt: (date) => `Calculada em ${date}`,
    weightValue: (kg) => `≈ ${kg} kg`,
    occupancy: 'Ocupação',
    volume: 'Volume',
    weight: 'Peso est.',
    placed: 'Itens',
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
