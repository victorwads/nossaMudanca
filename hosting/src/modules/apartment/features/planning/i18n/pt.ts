import type PlanningTranslation from './base';

const decimal = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

const pt: PlanningTranslation = {
  title: 'Apartamento novo',
  loading: 'Carregando a planta…',
  loadError: 'Não foi possível carregar a planta.',
  saveError: 'Não foi possível salvar a última alteração.',
  tabsLabel: 'Visualização do apartamento',
  tabs: { planta: 'Planta 2D', '3d': '3D', moveis: 'Móveis' },
  exportJson: 'Exportar JSON',
  replacePlan: 'Trocar planta',
  confirmReplace:
    'Apagar a planta e os móveis desta mudança para importar outra? Exporte o JSON antes se quiser guardar.',
  warningsSummary: (count) =>
    count === 1 ? '1 móvel com aviso de posição.' : `${count} móveis com aviso de posição.`,
  warnings: {
    outsidePlan: 'Fora da planta ou atravessando uma parede externa.',
    outsideRoom: 'Atravessa o limite do cômodo.',
    overlap: (other) => `Sobreposto a: ${other}`,
  },
  area: (squareMeters) => `${decimal(squareMeters)} m²`,
  dimensions: (width, depth, height) =>
    `${decimal(width)} × ${decimal(depth)} × ${decimal(height)} cm (L × P × A)`,
  setup: {
    subtitle: 'Comece com a planta do apartamento novo.',
    importTitle: 'Importar JSON',
    importDescription:
      'Envie um arquivo exportado por este app ou um projeto salvo no Encaixe (appinterface).',
    importAction: 'Escolher arquivo JSON',
    working: 'Salvando a planta…',
    templateTitle: 'Usar modelo HIGH',
    templateDescription: 'Planta HIGH de 3 quartos já mobiliada, para ajustar depois.',
    templateAction: 'Usar modelo HIGH',
    importErrorsTitle: 'O arquivo não pôde ser importado:',
    storedInvalidTitle:
      'A planta salva nesta mudança está incompleta. Importe um JSON ou use o modelo para substituí-la:',
  },
  importWarningsTitle: 'Importado com observações:',
  plan2d: {
    label: 'Planta do apartamento com os móveis',
    rotate: 'Girar 90°',
    hint: 'Arraste um móvel para mudar de lugar; toque nele e use o botão de girar. Setas e R também funcionam.',
    edit: 'Editar móvel',
  },
  scene3d: {
    label: 'Apartamento em 3D com os móveis',
    loading: 'Carregando o 3D…',
    unavailable: 'Este navegador não consegue mostrar o 3D.',
    hint: 'Arraste para girar, use dois dedos ou a roda do mouse para aproximar.',
  },
  furniture: {
    title: (count) => (count === 1 ? '1 móvel' : `${count} móveis`),
    listLabel: (room) => `Móveis de ${room}`,
    add: 'Adicionar móvel',
    empty: 'Nenhum móvel ainda.',
    noRoom: 'Sem cômodo',
    goesInTruck: 'Vai no caminhão',
    warningLine: (warning) => `⚠️ ${warning}`,
    editTitle: 'Editar móvel',
    newTitle: 'Novo móvel',
    close: 'Fechar',
    name: 'Nome',
    namePlaceholder: 'Ex.: Sofá',
    width: 'Largura (cm)',
    depth: 'Profundidade (cm)',
    height: 'Altura (cm)',
    room: 'Cômodo',
    noRoomOption: 'Sem cômodo',
    goesInTruckLabel: 'Vai no caminhão',
    goesInTruckDescription: 'Entra no planejamento da carga do caminhão.',
    save: 'Salvar',
    remove: 'Remover móvel',
    confirmRemove: (name) => `Remover “${name}” da planta?`,
    nameRequired: 'Informe o nome do móvel.',
    dimensionsInvalid: 'Informe largura, profundidade e altura em cm (maiores que zero).',
  },
};

export default pt;
