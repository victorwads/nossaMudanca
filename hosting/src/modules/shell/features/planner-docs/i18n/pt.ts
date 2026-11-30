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
        'ID do modelo retornado por home_list_models para a mudança atual, como sofa ou o modelo padrão cardboard-box. Se o modelo não estiver disponível, o móvel vira um bloco com as mesmas dimensões.',
      'materialId / materialOverrides':
        'materialId aplica um material geral; materialOverrides associa nomes de slots a IDs de materiais. Por slot, a ordem é: substituição, material geral, material padrão do modelo.',
    },
  },
  models: {
    title: 'Modelos padrão e da mudança',
    intro:
      'Caixa (cardboard-box) é o único modelo padrão. Os modelos personalizados são compartilhados entre os membros da mudança e ficam em moves/{moveId}/models/{slug}. O slug é gerado a partir do nome na criação do modelo.',
    fields: {
      name: 'Nome exibido. Você também pode informar nameEn para inglês e kind para classificar o modelo.',
      defaultDims: 'Dimensões de referência em metros, na ordem largura, profundidade e altura.',
      materialSlots:
        'Cada slot de uma peça ou nome de material do GLB aponta para um materialId do registro. Um slot só aceita cor hexadecimal se o material for tintable.',
      parts:
        'Peças procedurais em forma de caixa, com centro [x, y, z], tamanho e slot. Y aponta para cima, e o visualizador ajusta a geometria às dimensões do móvel. Radius arredonda as quinas. Informe parts ou file.',
      file: 'Caminho do arquivo GLB relativo à pasta moves/{moveId}/models/ da mudança no Storage. Informe file ou parts. O caminho do exemplo é ilustrativo.',
    },
  },
  materials: {
    title: 'Registro versionado de materiais',
    intro:
      'Os materiais ficam registrados no pacote @nossa-mudanca/materials, não no Firestore. PBR significa renderização baseada em física: a superfície reage à luz de acordo com suas propriedades.',
    fields: {
      'id / type / category':
        'ID estável, tipo (textured ou tintable) e categoria, como wood, fabric, glass ou metal. Consulte os materiais com home_list_materials ou home_get_material.',
      'color / roughness / metalness':
        'Cor base, rugosidade (0 = liso) e aparência metálica (1 = metal). Rugosidade e metalness vão de 0 a 1.',
      'transmission / ior':
        'Transmissão de luz e índice de refração; o vidro, por exemplo, tem transmissão alta.',
      maps: 'Texturas opcionais de cor (map), relevo aparente (normalMap) e rugosidade (roughnessMap), servidas em /materials/.',
    },
  },
  transfer: {
    title: 'Importar e exportar',
    intro:
      'Comece pelo exemplo completo ou exporte seu plano para editar uma cópia. A planta pode referenciar modelos e materiais por ID, mas importá-la não cria esses registros.',
    fields: {
      '01 · Importar':
        'Copie o exemplo completo, salve como apartamento.json e escolha Importar → Importar planta JSON no Apartamento. Arquivos brutos do Encaixe (appinterface) importam somente a planta.',
      '02 · Migrar do appinterface':
        'Com o checkout appinterface ao lado do workspace e as dependências dos dois instaladas, rode pnpm export:appinterface na raiz. O exportador lê a planta salva e grava plan.json, furniture.json e models/*.json em ../exports-appinterface/, fora do Git. Geometria e materiais são aproximados.',
      '03 · Importar modelos e depois a planta':
        'Em /home, escolha Importar, selecione todos os JSONs de models/ em Importar modelos JSON e depois importe plan.json. Ele já inclui os objetos; furniture.json é só para conferência. Se já houver planta, importe os modelos em Modelos e materiais → Desta mudança antes de trocar a planta.',
      '04 · Exportar':
        'Com a planta aberta em Apartamento, selecione Exportar JSON para baixar o plano atual. Guarde a cópia antes de substituir uma planta: essa ação remove a planta atual.',
    },
  },
  completePlan: 'Plano completo · apartamento.json',
  roomExample: 'Um objeto em rooms',
  furnitureExample: 'Um objeto em furniture',
  procedural: 'Modelo procedural',
  glb: 'Modelo GLB',
  materialExample: 'Material texturizado do registro',
  openApartment: 'Abrir Apartamento',
};

export default pt;
