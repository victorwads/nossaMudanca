import type PlannerDocsTranslation from './base';

const pt: PlannerDocsTranslation = {
  link: 'Guia do planejador',
  title: 'Guia do planejador',
  subtitle:
    'Da planta ao caminhão: entenda os arquivos JSON que descrevem o apartamento, os móveis e a aparência em 3D.',
  eyebrow: 'REFERÊNCIA · JSON V1',
  index: 'Nesta página',
  copy: 'Copiar JSON',
  copied: 'Copiado!',
  copyFailed: 'Não foi possível copiar. Selecione o JSON e copie manualmente.',
  attributes: {
    attribute: 'Atributo',
    type: 'Tipo',
    required: 'Obrigatório',
    description: 'Descrição',
    yes: 'Sim',
    no: 'Não',
  },
  names: {
    plan: 'Apartamento novo',
    room: 'Sala de estar',
    sofa: 'Sofá',
    wood: 'Madeira natural',
  },
  plan: {
    title: 'Arquivo da planta',
    intro:
      'O arquivo da planta reúne os cômodos e os móveis. O exemplo completo abaixo pode ser importado no app; os demais blocos são trechos ou documentos de catálogo.',
    fields: {
      version: 'Use 1 para o formato atual.',
      name: 'Nome do plano, como “Apartamento novo”.',
      'rooms / furniture':
        'Inclua pelo menos um cômodo. A lista de móveis pode ficar vazia. Cada lista deve ter IDs únicos.',
    },
  },
  rooms: {
    title: 'Cômodos e paredes',
    intro:
      'As coordenadas são em metros. Na vista de cima, x cresce para a direita e y para baixo.',
    fields: {
      'id / name / kind':
        'Um identificador estável, um nome visível e um tipo como living, bedroom ou kitchen.',
      'x / y / width / depth':
        'Posição do canto superior esquerdo, largura e profundidade do retângulo.',
      outline:
        'Para um cômodo não retangular, passe pelo menos três vértices em ordem ao redor do perímetro, nas coordenadas da planta.',
      walls:
        'Segmentos opcionais, cada um com as extremidades a e b. Use segmentos separados para preservar aberturas.',
    },
  },
  furniture: {
    title: 'Móveis e transporte',
    intro:
      'O sofá do exemplo tem 225 × 90 × 85 cm e vai no caminhão. No arquivo, as mesmas medidas são gravadas em metros.',
    fields: {
      'id / name / kind': 'Identificador único, nome e tipo, como furniture, appliance ou bed.',
      roomId: 'Opcional. Quando informado, deve ser o id de um cômodo de rooms.',
      'w / d / h':
        'Largura, profundidade e altura em metros. O visualizador ajusta o modelo às medidas do móvel, não o contrário.',
      'x / z / rotation':
        'Centro do móvel na planta (z equivale ao y dos cômodos). Rotação em graus em torno do eixo vertical; elevation é a altura da base acima do piso, em metros.',
      transport:
        'none: não entra no plano de carga; truck: vai no caminhão; car: vai no carro. Arquivos antigos ainda aceitam goesInTruck; prefira transport.',
      modelId:
        'ID do documento do modelo. Sem modelo disponível, o móvel aparece como uma caixa com as mesmas dimensões.',
      'materialId / materialOverrides':
        'materialId aplica um material geral; materialOverrides associa nomes de slots a IDs de materiais. Por slot, a ordem é: substituição, material geral, material padrão do modelo.',
    },
  },
  models: {
    title: 'Catálogo de modelos',
    intro:
      'O catálogo é público para leitura. Os modelos ficam em catalog/models/items/{modelId}; o ID é a chave do documento, não um campo do JSON.',
    fields: {
      defaultDims:
        'Dimensões de referência do catálogo em metros, na ordem largura, profundidade e altura.',
      materialSlots:
        'Cada slot associa uma parte procedural ou o nome de um material do GLB a um defaultMaterialId do catálogo.',
      parts:
        'Geometria procedural: caixas com centro [x, y, z], tamanho e slot em relação ao volume unitário (a base fica em y = 0). O raio arredonda as quinas.',
      file: 'Modelo GLB: caminho do arquivo no Storage, sob catalog/. Use file ou parts, nunca os dois. O caminho do exemplo é ilustrativo.',
    },
  },
  materials: {
    title: 'Catálogo de materiais',
    intro:
      'Materiais ficam em catalog/materials/items/{materialId}. PBR significa renderização baseada em física: a superfície reage à luz de acordo com suas propriedades.',
    fields: {
      'type / category': 'Use type pbr e uma categoria como wood, fabric, glass, metal ou other.',
      'color / roughness / metalness':
        'Cor base, rugosidade (0 = liso) e aparência metálica (1 = metal). Rugosidade e metalness vão de 0 a 1.',
      'transmission / ior': 'Opcionais. Transmissão de luz e índice de refração, úteis para vidro.',
      maps: 'Mapas de cor (map), relevo aparente (normalMap) e rugosidade (roughnessMap), com caminhos no Storage sob catalog/. O caminho no exemplo é ilustrativo.',
    },
  },
  transfer: {
    title: 'Importar e exportar',
    intro:
      'Comece pelo exemplo completo ou exporte seu plano para editar uma cópia. Arquivos de planta não criam modelos nem materiais: apenas referenciam IDs do catálogo.',
    fields: {
      '01 · Importar':
        'Copie o exemplo completo, salve como apartamento.json e escolha Importar JSON no Apartamento. O formato do Encaixe (appinterface) também é aceito.',
      '02 · Exportar':
        'Com a planta aberta em Apartamento, selecione Exportar JSON para baixar o plano atual. Guarde a cópia antes de substituir uma planta: essa ação remove a planta atual.',
    },
  },
  completePlan: 'Plano completo · apartamento.json',
  roomExample: 'Um objeto em rooms',
  furnitureExample: 'Um objeto em furniture',
  procedural: 'Modelo procedural',
  glb: 'Modelo GLB',
  materialExample: 'Material PBR',
  openApartment: 'Abrir Apartamento',
};

export default pt;
